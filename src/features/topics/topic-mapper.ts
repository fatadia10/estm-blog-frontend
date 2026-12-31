import type { Category, Comment, PublicUser, Topic } from "@/domain/blog";
import { TopicServiceError } from "./topic-service-error";

const EXCERPT_MAX_LENGTH = 160;
const EXCERPT_MIN_CUT = 40;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

type UnknownRecord = Record<string, unknown>;

function invalid(what: string): never {
  throw new TopicServiceError("invalid-response", `Réponse inattendue du service : ${what}.`);
}

function asRecord(value: unknown, what: string): UnknownRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) invalid(what);
  return value as UnknownRecord;
}

function asText(value: unknown, what: string): string {
  if (typeof value !== "string" || value.trim() === "") invalid(what);
  return value as string;
}

function asId(value: unknown, what: string): string {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) invalid(what);
  return String(value);
}

function asDate(value: unknown, what: string): string {
  const text = asText(value, what);
  if (Number.isNaN(Date.parse(text))) invalid(what);
  return text;
}

/** Résumé : début du texte, coupé à un mot entier. Le service n'en fournit pas. */
export function makeExcerpt(body: string): string {
  const text = body.replace(/\s+/g, " ").trim();
  if (text.length <= EXCERPT_MAX_LENGTH) return text;
  const window = text.slice(0, EXCERPT_MAX_LENGTH + 1);
  const lastSpace = window.lastIndexOf(" ");
  const cut = lastSpace > EXCERPT_MIN_CUT ? window.slice(0, lastSpace) : text.slice(0, EXCERPT_MAX_LENGTH);
  return `${cut.replace(/[\s.,;:!?…-]+$/, "")}…`;
}

/** Ne garde que l'identifiant et le nom affiché : `username` n'est jamais transmis. */
function parseAuthor(value: unknown): PublicUser {
  const author = asRecord(value, "auteur");
  return { id: asId(author.id, "auteur.id"), displayName: asText(author.display_name, "auteur.display_name") };
}

export function parseCategory(value: unknown): Category {
  const category = asRecord(value, "catégorie");
  const color = asText(category.color_hex, "catégorie.color_hex");
  if (!COLOR_PATTERN.test(color)) invalid("catégorie.color_hex");
  return {
    id: asId(category.id, "catégorie.id"),
    code: asText(category.code, "catégorie.code"),
    name: asText(category.name, "catégorie.name"),
    color,
  };
}

export function parseTopic(value: unknown): Topic {
  const topic = asRecord(value, "sujet");
  const body = asText(topic.body, "sujet.body");
  return {
    id: asId(topic.id, "sujet.id"),
    title: asText(topic.title, "sujet.title"),
    excerpt: makeExcerpt(body),
    body,
    author: parseAuthor(topic.author),
    category: parseCategory(topic.category),
    publishedAt: asDate(topic.created_at, "sujet.created_at"),
  };
}

/** Un parent_id absent ou invalide n'empêche pas de lire le commentaire : il est affiché comme racine. */
function parseParentId(value: unknown): string | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? String(value) : null;
}

export function parseComment(value: unknown): Comment {
  const comment = asRecord(value, "commentaire");
  return {
    id: asId(comment.id, "commentaire.id"),
    topicId: asId(comment.topic_id, "commentaire.topic_id"),
    author: parseAuthor(comment.author),
    body: asText(comment.body, "commentaire.body"),
    parentId: parseParentId(comment.parent_id),
    publishedAt: asDate(comment.created_at, "commentaire.created_at"),
  };
}

function asArray(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) invalid(what);
  return value as unknown[];
}

/** Défense en profondeur : le service retire déjà le contenu masqué des lectures publiques. */
function isVisible(item: unknown): boolean {
  return !(typeof item === "object" && item !== null && (item as UnknownRecord).is_hidden === true);
}

export function parseCategories(payload: unknown): Category[] {
  return asArray(payload, "liste des catégories").filter(isVisible).map(parseCategory);
}

export function parseTopicList(payload: unknown): Topic[] {
  const items = asArray(asRecord(payload, "liste des sujets").items, "liste des sujets");
  return items.filter(isVisible).map(parseTopic).sort(byNewestFirst);
}

export function parseCommentList(payload: unknown): Comment[] {
  return asArray(payload, "liste des commentaires").filter(isVisible).map(parseComment);
}

function byNewestFirst(a: Topic, b: Topic): number {
  return Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || Number(b.id) - Number(a.id);
}
