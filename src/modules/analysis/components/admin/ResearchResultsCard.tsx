import { useState, type ReactNode } from "react";
import { ChevronDown, FileWarning, Microscope } from "lucide-react";
import {
  researchAdminApi, type Phase4Results, type Phase5Results, type Phase5Row, type ResearchFileCheck,
} from "../../../../api/endpoints";
import { CardShell, DISPLAY, MONO } from "../../../../shared/ui";
import { Skeleton } from "../../../../app/components/ui/skeleton";
import { dateTime, pctPlain } from "../../format";
import CopyHash from "../CopyHash";
import { ErrorBanner } from "../Feedback";
import { CardHeader, ciText, InfoRow, Pill, ptText, useLoad } from "./researchUi";

const REFERENCE_LABEL: Record<string, string> = {
  tout_accepter: "Tout accepter (référence)",
  strategie_seule: "Stratégie seule (référence)",
};

/**
 * Resultats de recherche des phases 4 et 5, relus par le back dans le dossier d'export (lecture seule), pour
 * expliquer la demarche : regle ecrite avant, configuration retenue, test unique, conclusion. Sur une machine
 * sans ces fichiers, le back le dit et la carte affiche son message.
 */
export default function ResearchResultsCard() {
  const { data, error, reload } = useLoad(researchAdminApi.results);
  return (
    <CardShell className="overflow-hidden">
      <CardHeader title="Résultats de recherche"
        text="Relus dans les fichiers écrits par les scripts hors ligne (walk_forward.py, holdout.py) ; rien n'est recalculé. Les empreintes des CSV sont vérifiées." />
      <div className="p-5 space-y-6">
        {error ? <ErrorBanner message={error} onRetry={reload} />
          : !data ? <Skeleton className="h-40 w-full" />
          : (
            <>
              <Phase4 p={data.phase4} />
              <div className="border-t border-border/60" />
              <Phase5 p={data.phase5} />
            </>
          )}
      </div>
    </CardShell>
  );
}

function Missing({ message }: { message?: string }) {
  return (
    <div role="status" className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-4 py-3 text-[12px] text-muted-foreground">
      <FileWarning className="w-4 h-4 shrink-0 mt-0.5" />{message ?? "Fichiers absents."}
    </div>
  );
}

function Files({ files }: { files?: ResearchFileCheck[] }) {
  if (!files?.length) return null;
  return (
    <p className="text-[11px] text-muted-foreground">
      Fichiers :{" "}
      {files.map((f, i) => (
        <span key={f.file}>
          {i > 0 && " · "}
          <span style={MONO}>{f.file}</span>{" "}
          {f.identical ? <span className="text-emerald-700 dark:text-emerald-400">empreinte vérifiée</span>
            : !f.present ? <span className="text-amber-700 dark:text-amber-300">absent</span>
            : <span className="text-red-700 dark:text-red-400">empreinte différente de la description</span>}
        </span>
      ))}
    </p>
  );
}

/** Texte replie par defaut (regles longues). */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex items-center gap-1 text-[12px] font-medium text-blue-600">
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />{title}
      </button>
      {open && <div className="mt-2 text-[12px] text-muted-foreground space-y-1.5">{children}</div>}
    </div>
  );
}

function Phase4({ p }: { p: Phase4Results }) {
  const label = (id: string) => REFERENCE_LABEL[id] ?? p.configurations?.find((c) => c.id === id)?.label ?? id;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <h4 className="text-[13px] font-semibold text-foreground" style={DISPLAY}>Phase 4 · validation glissante</h4>
        <span className="text-[11px] text-muted-foreground">13 instruments pilotes, 6 plis de validation de 2 ans (2009-2020), 12 configurations</span>
      </div>
      {!p.available ? <Missing message={p.message} /> : (
        <>
          <div className="rounded-lg bg-muted/30 px-4 py-3 text-[12px] space-y-1">
            <p><b className="text-foreground">Règle de choix, écrite avant le calcul :</b> <span className="text-muted-foreground">{p.selectionRule}</span></p>
          </div>
          {p.decision && <ul className="list-disc pl-5 space-y-1 text-[12px] text-foreground">{p.decision.map((d) => <li key={d}>{d}</li>)}</ul>}
          {p.summaries && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-[12px]">
                <thead>
                  <tr className="text-[10px] uppercase tracking-widest text-muted-foreground bg-muted/20 text-left">
                    <th className="px-3 py-2">Configuration</th>
                    <th className="px-3 py-2 text-right">Écart moyen / trade</th>
                    <th className="px-3 py-2 text-right">Écart-type</th>
                    <th className="px-3 py-2 text-right">Plis gagnés</th>
                    <th className="px-3 py-2 text-right">IC 95 %</th>
                    <th className="px-3 py-2 text-right">AUC</th>
                    <th className="px-3 py-2 text-right">Brier</th>
                    <th className="px-3 py-2 text-right">Part acceptée (choix / validation)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {p.summaries.map((s) => (
                    <tr key={s.config} className={s.retained ? "bg-blue-50/60 dark:bg-blue-950/20" : !s.candidate ? "bg-muted/10" : ""}>
                      <td className="px-3 py-2 text-foreground">
                        {label(s.config)} {s.retained && <Pill tone="explo">retenue</Pill>}
                      </td>
                      <td className="px-3 py-2 text-right" style={MONO}>{ptText(s.meanDelta)}</td>
                      <td className="px-3 py-2 text-right text-muted-foreground" style={MONO}>{ptText(s.stdDelta).replace("+", "")}</td>
                      <td className="px-3 py-2 text-right" style={MONO}>{s.foldsWon} / 6</td>
                      <td className="px-3 py-2 text-right text-muted-foreground" style={MONO}>{s.candidate || s.config === "strategie_seule" ? ciText(s.ciLow, s.ciHigh) : "—"}</td>
                      <td className="px-3 py-2 text-right" style={MONO}>{s.meanAuc.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right" style={MONO}>{s.meanBrier.toFixed(4)}</td>
                      <td className="px-3 py-2 text-right text-muted-foreground" style={MONO}>{pctPlain(s.meanSelectionAcceptedShare)} / {pctPlain(s.meanValidationAcceptedShare)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">
            Écart = rendement net moyen des trades acceptés − rendement moyen de tous les trades du pli (« tout accepter »), en points de pourcentage par trade.
            Score optimiste : meilleure de 12 configurations choisie sur ces mêmes plis. Le juge est le test de la phase 5.
          </p>
          <Fold title="Régimes de volatilité et diagnostics">
            {p.regimesRule && <p><b className="text-foreground">Règle des régimes :</b> {p.regimesRule}</p>}
            {p.regimes && <p><b className="text-foreground">Résultat :</b> {p.regimes}</p>}
            {p.retainedMinusStrategyOnly && (
              <p><b className="text-foreground">Diagnostic ajouté après les résultats :</b> retenue − stratégie seule {ptText(p.retainedMinusStrategyOnly.meanDiff)} par trade,
                meilleure dans {p.retainedMinusStrategyOnly.foldsRetainedBetter} plis sur 6, IC apparié {ciText(p.retainedMinusStrategyOnly.ciLow, p.retainedMinusStrategyOnly.ciHigh)}
                {p.retainedMinusStrategyOnly.ciLow <= 0 && p.retainedMinusStrategyOnly.ciHigh >= 0 ? " : l'intervalle contient 0, aucune des deux n'est démontrée meilleure." : "."}</p>
            )}
            {p.bootstrapRule && <p><b className="text-foreground">Intervalles :</b> {p.bootstrapRule}</p>}
          </Fold>
          <Files files={p.files} />
          {p.generatedAt && <p className="text-[11px] text-muted-foreground">Calculé le {dateTime(p.generatedAt)} · dossier <span style={MONO}>{p.directory}</span></p>}
        </>
      )}
    </section>
  );
}

function Phase5({ p }: { p: Phase5Results }) {
  const approach = (id: string) => p.approaches?.[id] ?? id;
  const principal = (p.results ?? []).filter((r) => r.block === "principal");
  const principalComparisons = (p.comparisons ?? []).filter((c) => c.block === "principal");
  const v1 = (p.results ?? []).filter((r) => r.approach === "lr_C1.0_v1");
  const blockLabel = (id: string) => p.blocks?.find((b) => b.id === id)?.label ?? id;
  const n = p.counts?.principal;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <h4 className="text-[13px] font-semibold text-foreground" style={DISPLAY}>Phase 5 · test unique sur des instruments jamais vus</h4>
        {n && <span className="text-[11px] text-muted-foreground">bloc principal : {n.instruments} instruments, {n.trades.toLocaleString("fr-FR")} trades entrés à partir de 2021</span>}
      </div>
      {!p.available ? <Missing message={p.message} /> : (
        <>
          {/* Conclusion selon la regle ecrite avant le test : seule partie qui decide */}
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-[13px] text-blue-950 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-100 space-y-1">
            <p className="font-semibold">Conclusion, selon la règle écrite avant le test (bloc principal seulement)</p>
            <ul className="list-disc pl-5 space-y-0.5">
              {Object.entries(p.decision ?? {}).map(([k, v]) => <li key={k}>{v}</li>)}
            </ul>
          </div>
          {principalComparisons.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {principalComparisons.map((c) => (
                <div key={c.comparison} className="rounded-lg border border-border/60 p-3 text-[12px]">
                  <p className="text-muted-foreground">{approach(c.a)} − {approach(c.b)}</p>
                  <p className="text-foreground font-semibold mt-0.5" style={MONO}>{ptText(c.meanGap, 3)} par trade · IC apparié {ciText(c.ciLow, c.ciHigh)}</p>
                </div>
              ))}
            </div>
          )}
          {principal.length > 0 && <ResultsTable rows={principal} approach={approach} />}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8">
            <div>
              <InfoRow label="Modèles figés le">{dateTime(p.frozenAt)}</InfoRow>
              <InfoRow label="Commit du gel"><CopyHash value={p.commit} label="empreinte du commit" /></InfoRow>
              <InfoRow label="Manifeste du gel"><CopyHash value={p.manifestSha256} label="empreinte du manifeste" /></InfoRow>
            </div>
            <div>
              <InfoRow label="Test lancé le">{dateTime(p.generatedAt)}</InfoRow>
              <InfoRow label="Lancement">{p.run ?? "—"}</InfoRow>
              <InfoRow label="Dossier"><span style={MONO}>{p.directory}</span></InfoRow>
            </div>
          </div>
          <Fold title="Règle de conclusion, blocs et report de « stratégie seule »">
            {p.conclusionRule && <p><b className="text-foreground">Règle :</b> {p.conclusionRule}</p>}
            {p.blocks?.map((b) => <p key={b.id}><b className="text-foreground">{b.decisive ? "Décisif" : "Indicatif"} :</b> {b.label}</p>)}
            {p.strategyOnlyCarryOver && <p><b className="text-foreground">Stratégie seule :</b> {p.strategyOnlyCarryOver}</p>}
          </Fold>
          <Fold title="Blocs indicatifs (ne décident rien)">
            <ResultsTable rows={(p.results ?? []).filter((r) => r.block !== "principal")} approach={approach} withBlock blockLabel={blockLabel} />
          </Fold>

          {/* Observation sur v1 : ecrite APRES les resultats, separee de la conclusion */}
          {v1.length > 0 && (
            <div className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-3 text-[12px] text-violet-950 dark:border-violet-800 dark:bg-violet-950/30 dark:text-violet-100 space-y-1.5">
              <p className="flex items-center gap-2 font-semibold"><Microscope className="w-4 h-4" />Observation exploratoire, écrite après les résultats (hors de la conclusion)</p>
              <p>
                La régression logistique v1 (sans les régimes) n'était pas la configuration retenue d'avance (3 plis sur 6 en phase 4).
                Au test, elle fait mieux que « tout accepter » dans les trois blocs :
              </p>
              <ul className="list-disc pl-5" style={MONO}>
                {v1.map((r) => <li key={r.block}>{r.block} : {ptText(r.delta)} par trade, IC {ciText(r.ciLow, r.ciHigh)}, {pctPlain(r.acceptedShare)} acceptés</li>)}
              </ul>
              <p>Plusieurs approches sont affichées : ce n'est pas une conclusion du test. C'est ce modèle que sert le service IA, avec le statut « exploratoire, non validé par un test propre ».</p>
            </div>
          )}

          {p.limits && p.limits.length > 0 && (
            <Fold title={`Limites (${p.limits.length})`}>
              <ul className="list-disc pl-5 space-y-1">{p.limits.map((l) => <li key={l}>{l}</li>)}</ul>
            </Fold>
          )}
          <Files files={p.files} />
        </>
      )}
    </section>
  );
}

function ResultsTable({ rows, approach, withBlock = false, blockLabel }: {
  rows: Phase5Row[]; approach: (id: string) => string; withBlock?: boolean; blockLabel?: (id: string) => string;
}) {
  if (rows.length === 0) return <p className="text-[12px] text-muted-foreground">Aucune ligne.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-[12px]">
        <thead>
          <tr className="text-[10px] uppercase tracking-widest text-muted-foreground bg-muted/20 text-left">
            {withBlock && <th className="px-3 py-2">Bloc</th>}
            <th className="px-3 py-2">Approche</th>
            <th className="px-3 py-2 text-right">Trades</th>
            <th className="px-3 py-2 text-right">Part acceptée</th>
            <th className="px-3 py-2 text-right">Écart à « tout accepter »</th>
            <th className="px-3 py-2 text-right">IC 95 %</th>
            <th className="px-3 py-2 text-right">AUC</th>
            <th className="px-3 py-2 text-right">Brier</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {rows.map((r) => (
            <tr key={`${r.block}-${r.approach}`} className={r.approach === "lr_C1.0_v2" ? "bg-blue-50/60 dark:bg-blue-950/20" : ""}>
              {withBlock && <td className="px-3 py-2 text-muted-foreground" title={blockLabel?.(r.block)}>{r.block}</td>}
              <td className="px-3 py-2 text-foreground">{approach(r.approach)}</td>
              <td className="px-3 py-2 text-right" style={MONO}>{r.rows.toLocaleString("fr-FR")}</td>
              <td className="px-3 py-2 text-right" style={MONO}>{pctPlain(r.acceptedShare)}</td>
              <td className="px-3 py-2 text-right" style={MONO}>{ptText(r.delta)}</td>
              <td className="px-3 py-2 text-right text-muted-foreground" style={MONO}>{r.delta === 0 && r.ciLow === 0 && r.ciHigh === 0 ? "—" : ciText(r.ciLow, r.ciHigh)}</td>
              <td className="px-3 py-2 text-right" style={MONO}>{r.auc.toFixed(3)}</td>
              <td className="px-3 py-2 text-right" style={MONO}>{r.brier.toFixed(4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
