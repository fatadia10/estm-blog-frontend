// Données synthétiques réservées aux tests. Aucune page ne les importe : en cas de panne du service, l’interface affiche une erreur.
import type { Category, PublicUser, Topic } from "@/domain/blog";

export const demoAuthor: PublicUser = {
  id: "demo-arona",
  displayName: "Arona",
};

export const categories: Category[] = [
  { id: "cat-actualites", code: "actualites-estm", name: "Actualités ESTM", color: "#1D4ED8" },
  { id: "cat-vie", code: "vie-etudiante", name: "Vie étudiante", color: "#BE123C" },
  { id: "cat-tech", code: "technologie", name: "Technologie", color: "#0F766E" },
  { id: "cat-management", code: "management-entrepreneuriat", name: "Management & entrepreneuriat", color: "#7C3AED" },
  { id: "cat-projets", code: "projets-etudiants", name: "Projets étudiants", color: "#B45309" },
  { id: "cat-carrieres", code: "carrieres-stages", name: "Carrières & stages", color: "#0369A1" },
  { id: "cat-evenements", code: "evenements", name: "Événements", color: "#C2410C" },
  { id: "cat-ressources", code: "ressources-conseils", name: "Ressources & conseils", color: "#4D7C0F" },
];
const categoryByCode = (code: string) => {
  const category = categories.find((item) => item.code === code);
  if (!category) throw new Error(`Categorie de demonstration absente : ${code}`);
  return category;
};

export const demoTopics: Topic[] = [
  {
    id: "topic-1",
    title: "Le forum ESTM : mode d'emploi",
    excerpt: "Quelques repères pour publier une question utile et répondre avec précision.",
    body: "Ce forum de démonstration permet de partager une question, une ressource ou un retour d'expérience. Les données affichées ici sont entièrement fictives.",
    author: demoAuthor,
    category: categoryByCode("actualites-estm"),
    publishedAt: "2026-11-18T09:00:00Z",
  },
  {
    id: "topic-2",
    title: "Préparer la démonstration d'un projet étudiant",
    excerpt: "Une liste courte pour présenter le besoin, le parcours et les preuves.",
    body: "Commencez par le problème traité, montrez ensuite un parcours complet, puis terminez par les tests réellement exécutés et les limites connues.",
    author: demoAuthor,
    category: categoryByCode("projets-etudiants"),
    publishedAt: "2026-11-20T14:30:00Z",
  },
  {
    id: "topic-3",
    title: "Trois repères pour une interface React accessible",
    excerpt: "Structure sémantique, navigation clavier et états explicites.",
    body: "Utilisez les éléments HTML pour leur sens, vérifiez le parcours sans souris et rendez visibles les états de chargement, de succès et d'erreur.",
    author: demoAuthor,
    category: categoryByCode("technologie"),
    publishedAt: "2026-11-22T11:15:00Z",
  },
  {
    id: "topic-4",
    title: "Questions à préparer avant un entretien de stage",
    excerpt: "Clarifier la mission, l'encadrement et les critères de réussite.",
    body: "Préparez des questions sur les objectifs de la mission, les outils utilisés, le suivi prévu et la manière dont votre travail sera évalué.",
    author: demoAuthor,
    category: categoryByCode("carrieres-stages"),
    publishedAt: "2026-11-24T08:45:00Z",
  },
];
