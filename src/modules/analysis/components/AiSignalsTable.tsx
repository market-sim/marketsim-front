import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import type { AiExaminedSignal } from "../../../api/endpoints";
import { CardShell, DISPLAY, MONO } from "../../../shared/ui";
import { Button } from "../../../app/components/ui/button";
import {
  contributionText, DECISION_LABEL, OUTCOME_LABEL, paginate, probabilityText, sortSignals,
  type SignalFilter, type SignalSort, type SignalSortKey,
} from "../aiFilter";
import { gainClass, pctSigned } from "../format";
import { OUTLINE_DARK } from "./Feedback";

const PAGE_SIZE = 25;

const DECISION_CLASS = {
  ACCEPTER: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  IGNORER: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  HORS_DOMAINE: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
} as const;

const FILTERS: { id: SignalFilter; label: string }[] = [
  { id: "ALL", label: "Toutes" },
  { id: "ACCEPTER", label: "Acceptées" },
  { id: "IGNORER", label: "Ignorées" },
  { id: "HORS_DOMAINE", label: "Hors du domaine" },
];

/**
 * Entrees examinees par le filtre IA : une ligne par signal d'achat du backtest sans filtre. Pour une entree
 * ignoree, le resultat est celui du trade qu'elle aurait donne (suivi sans argent) : perte evitee ou gain manque.
 */
export default function AiSignalsTable({ signals, threshold }: { signals: AiExaminedSignal[]; threshold: number }) {
  const [filter, setFilter] = useState<SignalFilter>("ALL");
  const [sort, setSort] = useState<SignalSort>({ key: "signalDate", direction: "asc" });
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => sortSignals(signals, filter, sort), [signals, filter, sort]);
  const shown = paginate(sorted, page, PAGE_SIZE);
  const count = (id: SignalFilter) => (id === "ALL" ? signals.length : signals.filter((s) => s.decision === id).length);

  const sortBy = (key: SignalSortKey) => {
    setSort((s) => (s.key === key ? { key, direction: s.direction === "asc" ? "desc" : "asc" } : { key, direction: key === "signalDate" ? "asc" : "desc" }));
    setPage(0);
  };
  const header = (key: SignalSortKey | null, label: string, align: "left" | "right" = "left") => {
    const active = key != null && sort.key === key;
    const cls = `sticky top-0 bg-card border-b border-border/60 py-3 px-3 ${align === "right" ? "text-right" : "text-left"}`;
    if (key == null) return <th key={label} className={cls}>{label}</th>;
    return (
      <th key={label} className={cls} aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
        <button type="button" onClick={() => sortBy(key)} className={`inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-widest hover:text-foreground ${active ? "text-foreground" : ""}`}>
          {label}
          {active && (sort.direction === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
        </button>
      </th>
    );
  };

  return (
    <CardShell className="overflow-hidden">
      <div className="px-5 py-4 border-b border-border/60 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground" style={DISPLAY}>Signaux examinés par le filtre</h3>
          <span className="text-[11px] text-muted-foreground">
            Accepté si la probabilité de gain est au moins {probabilityText(threshold)} · 3 plus fortes contributions au log-odds
          </span>
        </div>
        <div role="group" aria-label="Filtrer par décision" className="flex w-fit flex-wrap gap-0.5 rounded-lg border border-border p-0.5">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setPage(0); }}
              className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors ${filter === f.id ? "bg-blue-600 text-white" : "text-muted-foreground hover:bg-muted/50"}`}>
              {f.label} ({count(f.id)})
            </button>
          ))}
        </div>
      </div>
      {sorted.length === 0 ? (
        <p className="px-5 py-6 text-center text-xs text-muted-foreground">Aucun signal dans cette catégorie.</p>
      ) : (
        <>
          <div className="overflow-auto max-h-[560px]">
            <table className="w-full min-w-[980px] text-[12px]">
              <thead>
                <tr className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                  {header("signalDate", "Signal")}
                  {header(null, "Entrée → sortie")}
                  {header("probability", "Probabilité", "right")}
                  {header("decision", "Décision")}
                  {header("returnRate", "Résultat du trade", "right")}
                  {header(null, "Issue")}
                  {header(null, "Principales contributions")}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {shown.items.map((s) => (
                  <tr key={`${s.signalDate}-${s.entryDate}`} className="align-top hover:bg-muted/10 transition-colors">
                    <td className="px-3 py-2.5 text-foreground" style={MONO}>{s.signalDate}</td>
                    <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap" style={MONO}>{s.entryDate} → {s.exitDate}</td>
                    <td className="px-3 py-2.5 text-right text-foreground" style={MONO}>{probabilityText(s.probability)}</td>
                    <td className="px-3 py-2.5">
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap ${DECISION_CLASS[s.decision]}`}>{DECISION_LABEL[s.decision]}</span>
                      {s.inModelTraining && <div className="text-[10px] text-amber-700 dark:text-amber-300 mt-1">dans l'apprentissage du modèle</div>}
                    </td>
                    <td className={`px-3 py-2.5 text-right ${gainClass(s.returnRate)}`} style={MONO}>{pctSigned(s.returnRate, 2)}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {s.decision === "IGNORER" && s.outcome
                        ? <span className={s.outcome === "PERTE_EVITEE" ? "text-emerald-700 dark:text-emerald-400" : s.outcome === "GAIN_MANQUE" ? "text-red-700 dark:text-red-400" : ""}>{OUTCOME_LABEL[s.outcome]}</span>
                        : s.decision === "HORS_DOMAINE" ? <span className="text-[11px]">{s.reason ?? "Passe sans filtre"}</span>
                        : <span className="text-[11px]">Trade pris</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      {s.contributions && s.contributions.length > 0 ? (
                        <ul className="space-y-0.5">
                          {s.contributions.map((c) => (
                            <li key={c.variable} className="flex gap-2 text-[11px]">
                              <span className={`w-14 shrink-0 text-right ${c.contribution > 0 ? "text-emerald-700 dark:text-emerald-400" : c.contribution < 0 ? "text-red-700 dark:text-red-400" : "text-muted-foreground"}`} style={MONO}>{contributionText(c.contribution)}</span>
                              <span className="text-foreground">{c.variable}</span>
                              {c.value != null && <span className="text-muted-foreground" style={MONO}>= {Number(c.value.toPrecision(4))}{c.imputed ? " (remplacée)" : ""}</span>}
                            </li>
                          ))}
                        </ul>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-border/60 text-[12px] text-muted-foreground">
            <span>{shown.page * PAGE_SIZE + 1}–{shown.page * PAGE_SIZE + shown.items.length} sur {sorted.length}</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className={OUTLINE_DARK} disabled={shown.page === 0} onClick={() => setPage(shown.page - 1)} aria-label="Page précédente"><ChevronLeft /></Button>
              <span style={MONO}>Page {shown.page + 1} / {shown.pages}</span>
              <Button variant="outline" size="sm" className={OUTLINE_DARK} disabled={shown.page >= shown.pages - 1} onClick={() => setPage(shown.page + 1)} aria-label="Page suivante"><ChevronRight /></Button>
            </div>
          </div>
        </>
      )}
    </CardShell>
  );
}
