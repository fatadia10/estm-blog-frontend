"use client";

import { useEffect, useRef, useState } from "react";
import type { Comment } from "@/domain/blog";

export const POLL_INTERVAL_MS = 15_000;
export const POLL_MAX_DELAY_MS = 120_000;
/** Nombre d'échecs de suite avant d'annoncer que la mise à jour est interrompue. */
export const POLL_FAILURES_BEFORE_NOTICE = 3;

export type PollState = "off" | "active" | "interrupted";

/** Délai avant la prochaine relecture : l'intervalle normal, doublé à chaque échec de suite, plafonné. */
export function nextPollDelay(baseMs: number, failures: number): number {
  return Math.min(baseMs * 2 ** Math.max(0, failures), POLL_MAX_DELAY_MS);
}

/** Délai demandé par le serveur (`Retry-After`, en secondes), borné ; `undefined` si la valeur est inutilisable. */
export function retryAfterMs(header: string | null): number | undefined {
  if (header === null || !/^\d{1,5}$/.test(header.trim())) return undefined;
  return Math.min(Number(header) * 1000, POLL_MAX_DELAY_MS);
}

type Options = {
  topicId: string;
  /** Faux : aucune requête (adresse du service non configurée côté serveur). */
  enabled: boolean;
  intervalMs?: number;
  onComments: (comments: Comment[]) => void;
};

/**
 * Relecture régulière et modérée des commentaires, par la route du site (jamais l'API centrale) :
 * une seule requête à la fois, enchaînement par minuteur (pas de rafale), pause quand l'onglet est caché,
 * recul en cas d'erreur, arrêt définitif si la clé est absente ou refusée, nettoyage au démontage.
 */
export function useCommentPolling({ topicId, enabled, intervalMs = POLL_INTERVAL_MS, onComments }: Options): PollState {
  const [state, setState] = useState<PollState>(enabled ? "active" : "off");
  const callback = useRef(onComments);
  useEffect(() => {
    callback.current = onComments;
  });

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let inFlight = false;
    let waitingForVisible = false;
    let failures = 0;
    let waitMs: number | undefined; // délai imposé par le serveur pour la prochaine relecture (429)
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    const schedule = () => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(tick, Math.max(nextPollDelay(intervalMs, failures), waitMs ?? 0));
    };

    async function tick() {
      if (stopped || inFlight) return;
      if (document.hidden) {
        waitingForVisible = true; // pas de requête en arrière-plan ; reprise dès le retour sur l'onglet
        return;
      }
      inFlight = true;
      waitMs = undefined;
      controller = new AbortController();
      try {
        const response = await fetch(`/api/topics/${encodeURIComponent(topicId)}/comments`, {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });
        waitMs = response.status === 429 ? (retryAfterMs(response.headers.get("Retry-After")) ?? intervalMs * 2) : undefined;
        const data: unknown = response.ok ? await response.json() : undefined;
        const status = typeof data === "object" && data !== null ? (data as { status?: unknown }).status : undefined;
        if (stopped) return;
        if (status === "ok" && Array.isArray((data as { comments?: unknown }).comments)) {
          failures = 0;
          setState("active");
          callback.current((data as { comments: Comment[] }).comments);
        } else if (response.status === 429) {
          // Trop de demandes : on patiente le temps demandé, sans message alarmant et sans compter un échec.
        } else if (status === "not-found") {
          stopped = true;
          return;
        } else {
          failures += 1;
          if (failures >= POLL_FAILURES_BEFORE_NOTICE) setState("interrupted");
        }
      } catch {
        if (stopped) return;
        failures += 1;
        if (failures >= POLL_FAILURES_BEFORE_NOTICE) setState("interrupted");
      } finally {
        inFlight = false;
      }
      schedule();
    }

    const onVisibility = () => {
      if (!document.hidden && waitingForVisible && !stopped) {
        waitingForVisible = false;
        clearTimeout(timer);
        void tick();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    schedule();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [topicId, enabled, intervalMs]);

  return enabled ? state : "off";
}
