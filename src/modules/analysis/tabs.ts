// Module 3 : onglets de la page /analysis et sections de l'administration, lus dans l'URL.
// Fonctions pures (testees par tests/aiFilter.test.cjs) : masquer un onglet n'est qu'un confort, le back reste
// l'arbitre (ses routes d'administration repondent 403 a un utilisateur ordinaire).

export type TabId = "technique" | "fondamentale" | "strategies" | "backtest" | "historique" | "comparaison" | "admin";
export type AdminSection = "defaults" | "results" | "stats" | "cache" | "research";

/** Ordre des onglets ; adminOnly : absent pour un utilisateur ordinaire. */
export const TAB_ORDER: { id: TabId; adminOnly?: boolean }[] = [
  { id: "technique" },
  { id: "fondamentale" },
  { id: "strategies" },
  { id: "backtest" },
  { id: "historique" },
  { id: "comparaison" },
  { id: "admin", adminOnly: true },
];

export const ADMIN_SECTIONS: AdminSection[] = ["defaults", "results", "stats", "cache", "research"];

/** Onglets visibles selon le role (seul « ADMIN » voit l'administration). */
export const visibleTabIds = (role: string | null | undefined): TabId[] =>
  TAB_ORDER.filter((t) => !t.adminOnly || role === "ADMIN").map((t) => t.id);

/** Onglet a afficher pour ?tab= : un onglet inconnu ou interdit ramene a l'analyse technique. */
export const resolveTab = (requested: string | null, role: string | null | undefined): TabId =>
  visibleTabIds(role).find((id) => id === requested) ?? "technique";

/** Section de l'administration pour ?section= (par defaut : parametres par defaut). */
export const resolveAdminSection = (requested: string | null): AdminSection =>
  ADMIN_SECTIONS.find((s) => s === requested) ?? "defaults";
