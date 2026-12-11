// Module 3 : affichage du filtre IA (exploratoire) d'un backtest. Fonctions pures, testees par
// tests/aiFilter.test.cjs (lancer : node src/modules/analysis/tests/aiFilter.test.cjs).
// Le back fait tout le calcul ; ici on ne fait que trier, paginer, nommer et reconnaitre les erreurs.
import axios from "axios";
import type { AiDecision, AiExaminedSignal, AiOutcome, BacktestMetrics } from "../../api/endpoints";

/** Libelles des decisions et des issues, en francais. */
export const DECISION_LABEL: Record<AiDecision, string> = {
  ACCEPTER: "Acceptée",
  IGNORER: "Ignorée",
  HORS_DOMAINE: "Hors du domaine",
};
export const OUTCOME_LABEL: Record<AiOutcome, string> = {
  PERTE_EVITEE: "Perte évitée",
  GAIN_MANQUE: "Gain manqué",
  RESULTAT_NUL: "Résultat nul",
};

/** Message affiche quand le service IA ne repond pas (le back renvoie 503 avec la meme instruction). */
export const IA_LAUNCH_HINT = "Lancez ai-services/module3/start-ia.bat dans le dépôt du back, puis relancez le backtest.";

/**
 * Vrai si l'erreur est le 503 du service IA (arrete ou trop lent) : le message du back commence par
 * « Service IA » (« Service IA arrêté : … » ou « Le service IA ne répond pas : … »).
 */
export function isIaUnavailable(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 503) return false;
  const message: unknown = error.response.data?.message;
  return typeof message === "string" && /service IA/i.test(message);
}

export type SignalFilter = "ALL" | AiDecision;
export type SignalSortKey = "signalDate" | "probability" | "returnRate" | "decision";
export interface SignalSort { key: SignalSortKey; direction: "asc" | "desc" }

/** Ordre des decisions pour le tri : acceptees, ignorees, hors du domaine. */
const DECISION_ORDER: Record<AiDecision, number> = { ACCEPTER: 0, IGNORER: 1, HORS_DOMAINE: 2 };

/**
 * Signaux filtres par decision puis tries. Une valeur absente (probabilite hors du domaine) va toujours en fin
 * de liste, quel que soit le sens. A egalite, l'ordre chronologique (date du signal) est garde.
 */
export function sortSignals(signals: AiExaminedSignal[], filter: SignalFilter, sort: SignalSort): AiExaminedSignal[] {
  const kept = filter === "ALL" ? signals : signals.filter((s) => s.decision === filter);
  const value = (s: AiExaminedSignal): number | string | undefined => {
    switch (sort.key) {
      case "signalDate": return s.signalDate;
      case "probability": return s.probability;
      case "returnRate": return s.returnRate;
      case "decision": return DECISION_ORDER[s.decision];
    }
  };
  const sign = sort.direction === "asc" ? 1 : -1;
  return kept
    .map((s, i) => ({ s, i }))
    .sort((a, b) => {
      const va = value(a.s);
      const vb = value(b.s);
      if (va === undefined && vb === undefined) return a.i - b.i;
      if (va === undefined) return 1;
      if (vb === undefined) return -1;
      if (va < vb) return -sign;
      if (va > vb) return sign;
      return a.s.signalDate < b.s.signalDate ? -1 : a.s.signalDate > b.s.signalDate ? 1 : a.i - b.i;
    })
    .map(({ s }) => s);
}

/** Une page d'une liste (pages numerotees a partir de 0 ; une page hors limites est ramenee a la derniere). */
export function paginate<T>(items: T[], page: number, size: number): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(0, page), pages - 1);
  return { items: items.slice(current * size, (current + 1) * size), page: current, pages };
}

/** Nombre de pertes evitees et de gains manques parmi les entrees ignorees. */
export function ignoredOutcomes(signals: AiExaminedSignal[]): { avoided: number; missed: number; flat: number } {
  let avoided = 0;
  let missed = 0;
  let flat = 0;
  for (const s of signals) {
    if (s.decision !== "IGNORER") continue;
    if (s.outcome === "PERTE_EVITEE") avoided++;
    else if (s.outcome === "GAIN_MANQUE") missed++;
    else flat++;
  }
  return { avoided, missed, flat };
}

/** Rendement moyen des trades d'une decision (null si aucun). */
export function meanReturn(signals: AiExaminedSignal[], decision: AiDecision): number | null {
  const kept = signals.filter((s) => s.decision === decision);
  return kept.length === 0 ? null : kept.reduce((sum, s) => sum + s.returnRate, 0) / kept.length;
}

/** Lignes du tableau « sans filtre / avec filtre » : la meme metrique lue des deux cotes. */
export const COMPARED_METRICS: { label: string; key: keyof BacktestMetrics; kind: "pct" | "ratio" | "count" | "rate" }[] = [
  { label: "Rendement total", key: "totalReturn", kind: "pct" },
  { label: "Rendement annualisé", key: "annualizedReturn", kind: "pct" },
  { label: "Ratio de Sharpe", key: "sharpe", kind: "ratio" },
  { label: "Drawdown maximum", key: "maxDrawdown", kind: "pct" },
  { label: "Nombre de trades", key: "tradeCount", kind: "count" },
  { label: "Trades gagnants", key: "winRate", kind: "rate" },
  { label: "Profit factor", key: "profitFactor", kind: "ratio" },
  { label: "Capital final", key: "finalCapital", kind: "count" },
];

/** Une ligne par seance pour le graphique : capital avec filtre, sans filtre (si fourni) et buy & hold. */
export interface AiCurveRow { date: string; filtered: number; unfiltered: number | null; buyHold: number }
export function curveRows(
  dates: string[], filtered: number[], buyHold: number[], unfiltered: number[] | undefined,
): AiCurveRow[] {
  // une courbe sans filtre de longueur differente ne peut pas etre alignee : on ne l'affiche pas
  const aligned = unfiltered && unfiltered.length === dates.length ? unfiltered : undefined;
  return dates.map((date, i) => ({ date, filtered: filtered[i], unfiltered: aligned ? aligned[i] : null, buyHold: buyHold[i] }));
}

/** Probabilite en pourcentage (0.4089 -> « 40.9 % », point decimal comme le reste du module), tiret si absente. */
export const probabilityText = (p: number | undefined | null) =>
  p == null || !Number.isFinite(p) ? "—" : `${(p * 100).toFixed(1)} %`;

/** Contribution au log-odds, signee, 3 decimales (« +0.412 », « −0.087 »). */
export const contributionText = (c: number) => `${c > 0 ? "+" : c < 0 ? "−" : ""}${Math.abs(c).toFixed(3)}`;
