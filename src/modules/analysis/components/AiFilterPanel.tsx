import { useMemo } from "react";
import { AlertTriangle, BrainCircuit } from "lucide-react";
import type { AiFilterReport, BacktestDetail, BacktestMetrics } from "../../../api/endpoints";
import { CardShell, DISPLAY, MONO } from "../../../shared/ui";
import { COMPARED_METRICS, curveRows, ignoredOutcomes, meanReturn, probabilityText } from "../aiFilter";
import { useChartColors } from "../chartTheme";
import { DASH, gainClass, money, num, pctPlain, pctSigned } from "../format";
import AiFilterChart from "./AiFilterChart";
import AiSignalsTable from "./AiSignalsTable";
import CopyHash from "./CopyHash";

/** Valeur d'une metrique comparee, au format de sa ligne. */
function metricText(m: BacktestMetrics | undefined, key: keyof BacktestMetrics, kind: string): string {
  if (!m) return DASH;
  const v = m[key] as number | null;
  if (key === "finalCapital") return money(v);
  if (kind === "pct") return pctSigned(v);
  if (kind === "rate") return pctPlain(v, 0);
  if (kind === "ratio") return num(v);
  return v == null ? DASH : String(v);
}

/** Petite tuile de compte. */
function Count({ label, value, sub, tone = "text-foreground" }: { label: string; value: number | string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-border/60 p-3">
      <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
      <p className={`text-lg font-semibold ${tone}`} style={MONO}>{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

/**
 * Bloc « filtre IA » d'un backtest filtre (onglet Backtest, Historique, detail admin). Le resultat principal
 * affiche au-dessus est celui AVEC le filtre ; ce bloc le compare au meme backtest sans filtre, sur les memes
 * donnees, et detaille chaque entree examinee. Le modele est exploratoire : le bandeau le dit toujours.
 */
export default function AiFilterPanel({ detail, report }: { detail: BacktestDetail; report: AiFilterReport }) {
  const c = useChartColors();
  const rows = useMemo(
    () => curveRows(detail.curves.dates, detail.curves.equity, detail.curves.buyHold, report.unfilteredCurve?.equity),
    [detail.curves, report.unfilteredCurve],
  );
  const splitAt = detail.splitDate ? rows.find((r) => r.date >= detail.splitDate!)?.date : undefined;
  const outcomes = ignoredOutcomes(report.signals);
  const acceptedMean = meanReturn(report.signals, "ACCEPTER");
  const ignoredMean = meanReturn(report.signals, "IGNORER");
  const k = report.counts;
  const model = report.model;

  // avertissements du back, plus le message sur les reglages s'il n'y est pas deja ; jamais replies
  const warnings = [...report.warnings];
  if (!report.training.sameAsTraining && !warnings.includes(report.training.message)) warnings.unshift(report.training.message);

  const columns: { name: string; range?: string; unfiltered?: BacktestMetrics; filtered?: BacktestMetrics }[] = [
    { name: "Période complète", range: `${detail.from} → ${detail.to}`, unfiltered: report.unfiltered, filtered: detail.metrics },
  ];
  if (detail.train && detail.test) {
    columns.push({ name: "Entraînement", range: `${detail.train.from} → ${detail.train.to}`, unfiltered: report.unfilteredTrain?.metrics, filtered: detail.train.metrics });
    columns.push({ name: "Test", range: `${detail.test.from} → ${detail.test.to}`, unfiltered: report.unfilteredTest?.metrics, filtered: detail.test.metrics });
  }

  return (
    <div className="space-y-4">
      {/* ── Bandeau : statut exploratoire et source des donnees ── */}
      <div role="note" className="rounded-xl border border-violet-200 bg-violet-50 px-5 py-4 text-[13px] text-violet-950 dark:border-violet-800 dark:bg-violet-950/30 dark:text-violet-100">
        <div className="flex items-start gap-3">
          <BrainCircuit className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1.5 min-w-0">
            <p className="font-semibold" style={DISPLAY}>Filtre IA exploratoire : {report.warning.charAt(0).toLowerCase() + report.warning.slice(1)}.</p>
            <p>
              Données : {report.data.label}
              {report.data.lastBarDate && !report.data.label.includes(report.data.lastBarDate) && <> (dernière barre le {report.data.lastBarDate})</>}.
            </p>
            {report.data.note && <p>{report.data.note}</p>}
            <p className="text-[12px] opacity-90">Règle : {report.rule}</p>
          </div>
        </div>
      </div>

      {/* ── Avertissements du back ── */}
      {warnings.length > 0 && (
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <ul className="space-y-1">
              {warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </div>
        </div>
      )}

      {/* ── Comptes et comparaison sans / avec filtre ── */}
      <CardShell className="p-5 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-foreground" style={DISPLAY}>Effet du filtre sur ce backtest</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Le même backtest est calculé sans filtre, sur les mêmes données et avec les mêmes réglages. Le filtre n'examine que ses entrées.
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <Count label="Entrées examinées" value={k.examined} />
          <Count label="Acceptées" value={k.accepted} sub={acceptedMean == null ? undefined : `Rendement moyen ${pctSigned(acceptedMean, 2)}`} tone="text-blue-700 dark:text-blue-300" />
          <Count label="Ignorées" value={k.ignored}
            sub={`${outcomes.avoided} perte${outcomes.avoided > 1 ? "s" : ""} évitée${outcomes.avoided > 1 ? "s" : ""}, ${outcomes.missed} gain${outcomes.missed > 1 ? "s" : ""} manqué${outcomes.missed > 1 ? "s" : ""}${ignoredMean == null ? "" : ` · moyenne ${pctSigned(ignoredMean, 2)}`}`} />
          <Count label="Hors du domaine" value={k.outOfDomain} sub="Passent sans filtre" tone={k.outOfDomain > 0 ? "text-amber-700 dark:text-amber-300" : "text-foreground"} />
          <Count label="Dans l'apprentissage" value={k.inModelTraining} sub="Résultat optimiste" tone={k.inModelTraining > 0 ? "text-amber-700 dark:text-amber-300" : "text-foreground"} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground bg-muted/20">
                <th className="text-left px-4 py-2.5" rowSpan={2}>Métrique</th>
                {columns.map((col) => (
                  <th key={col.name} colSpan={2} className="text-center px-4 pt-2.5 pb-1 border-l border-border/40">
                    {col.name}<div className="font-normal normal-case tracking-normal mt-0.5" style={MONO}>{col.range}</div>
                  </th>
                ))}
              </tr>
              <tr className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground bg-muted/20">
                {columns.flatMap((col) => [
                  <th key={`${col.name}-u`} className="text-right px-4 pb-2.5 border-l border-border/40">Sans filtre</th>,
                  <th key={`${col.name}-f`} className="text-right px-4 pb-2.5">Avec filtre</th>,
                ])}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {COMPARED_METRICS.map((row) => (
                <tr key={row.label} className="hover:bg-muted/10 transition-colors">
                  <td className="px-4 py-2 text-muted-foreground">{row.label}</td>
                  {columns.flatMap((col) => {
                    const tone = (m?: BacktestMetrics) => (row.kind === "pct" && m ? gainClass(m[row.key] as number) : "text-foreground");
                    return [
                      <td key={`${col.name}-u`} className={`px-4 py-2 text-right border-l border-border/40 ${tone(col.unfiltered)}`} style={MONO}>{metricText(col.unfiltered, row.key, row.kind)}</td>,
                      <td key={`${col.name}-f`} className={`px-4 py-2 text-right font-medium ${tone(col.filtered)}`} style={MONO}>{metricText(col.filtered, row.key, row.kind)}</td>,
                    ];
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardShell>

      {/* ── Courbes avec et sans filtre ── */}
      <CardShell className="p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-2">
          <h3 className="text-sm font-semibold text-foreground" style={DISPLAY}>Capital avec et sans le filtre IA</h3>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="w-3.5 h-0.5 rounded-full" style={{ background: c.blue }} />Avec filtre</span>
          {report.unfilteredCurve && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <svg width="14" height="2" aria-hidden="true"><line x1="0" y1="1" x2="14" y2="1" stroke={c.amber} strokeWidth="2" strokeDasharray="4 2" /></svg>Sans filtre
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className="w-3.5 h-0.5 rounded-full" style={{ background: c.neutral }} />Buy &amp; hold</span>
        </div>
        {!report.unfilteredCurve && (
          <p className="text-[11px] text-muted-foreground mb-2">Courbe sans filtre absente : ce backtest a été enregistré avant qu'elle soit ajoutée. Le tableau ci-dessus donne ses métriques.</p>
        )}
        <div className="h-72"><AiFilterChart rows={rows} splitAt={splitAt} /></div>
      </CardShell>

      <AiSignalsTable signals={report.signals} threshold={model.threshold} />

      {/* ── Modele ── */}
      <CardShell className="p-5">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <h3 className="text-sm font-semibold text-foreground" style={DISPLAY}>Modèle utilisé</h3>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-800 dark:bg-violet-950/40 dark:text-violet-200">
            {model.status === "EXPLORATORY" ? "Exploratoire" : model.status ?? "Statut inconnu"}
          </span>
          {model.statusLabel && <span className="text-[12px] text-muted-foreground">{model.statusLabel}</span>}
        </div>
        {[
          ["Nom", model.name],
          ["Approche", model.approach],
          ["Variables", model.featureVersion],
          ["Seuil", `${probabilityText(model.threshold)} (${model.threshold})`],
          ["Règle de décision", model.decisionRule],
          ["Registre", model.registered ? `enregistré (modèle ${model.registryModelId} de cette base)` : "non enregistré dans cette base"],
          ["Temps du service IA", report.serviceMs == null ? DASH : `${report.serviceMs} ms`],
        ].map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-3 py-1.5 border-b border-border/40 text-[12px]">
            <span className="text-muted-foreground shrink-0">{label}</span>
            <span className="font-medium text-foreground text-right">{value}</span>
          </div>
        ))}
        <div className="flex items-start justify-between gap-3 py-1.5 border-b border-border/40 text-[12px]">
          <span className="text-muted-foreground shrink-0">Empreinte de la fiche</span>
          <span className="font-medium text-foreground"><CopyHash value={model.modelCardSha256} label="empreinte de la fiche" /></span>
        </div>
        <div className="flex items-start justify-between gap-3 py-1.5 text-[12px]">
          <span className="text-muted-foreground shrink-0">Empreinte du modèle (joblib)</span>
          <span className="font-medium text-foreground"><CopyHash value={model.joblibSha256} label="empreinte du modèle" /></span>
        </div>
        {model.statusNote && (
          <p className="mt-3 rounded-lg bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground"><b className="text-foreground">Note du registre :</b> {model.statusNote}</p>
        )}
      </CardShell>
    </div>
  );
}
