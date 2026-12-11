import { useState } from "react";
import { BrainCircuit, Loader2, PlayCircle, RefreshCw, ShieldCheck } from "lucide-react";
import {
  researchAdminApi, type IaBacktestParityReport, type IaParityReport, type ResearchSnapshotIntegrity,
} from "../../../../api/endpoints";
import { errorMessage } from "../../../../api/client";
import { CardShell, MONO } from "../../../../shared/ui";
import { Button } from "../../../../app/components/ui/button";
import { Skeleton } from "../../../../app/components/ui/skeleton";
import { IA_LAUNCH_HINT } from "../../aiFilter";
import { dateTime } from "../../format";
import CopyHash from "../CopyHash";
import { ErrorBanner, OUTLINE_DARK } from "../Feedback";
import ResearchResultsCard from "./ResearchResultsCard";
import { CardHeader, InfoRow, Pill, useLoad } from "./researchUi";

/**
 * Section « Recherche IA » de l'administration du module 3 : etat du service IA, registre des jeux de donnees et
 * des modeles, instantanes figes, resultats des phases 4 et 5, controles de parite. LECTURE SEULE : aucune route
 * appelee ici ne modifie la base ni les fichiers (pas de suppression, d'enregistrement ni d'import).
 */
export default function AdminResearch() {
  return (
    <div className="space-y-4">
      <ServiceCard />
      <ResearchResultsCard />
      <ControlsCard />
      <RegistryCard />
      <SnapshotsCard />
    </div>
  );
}

/** Etat du service IA (GET …/ai/status, toujours 200) et concordance avec le registre. */
function ServiceCard() {
  const { data: s, error, loading, reload } = useLoad(researchAdminApi.aiStatus);
  return (
    <CardShell className="overflow-hidden">
      <CardHeader title="Service IA" text="Service Python (ai-services/module3) qui sert le modèle v1 au moteur de backtest ; il tourne sur la machine du back.">
        <Button variant="outline" size="sm" className={OUTLINE_DARK} onClick={reload} disabled={loading}>
          <RefreshCw className={loading ? "animate-spin" : ""} />Actualiser
        </Button>
      </CardHeader>
      <div className="p-5">
        {error ? <ErrorBanner message={error} onRetry={reload} />
          : !s ? <Skeleton className="h-24 w-full" />
          : !s.reachable ? (
            <div role="status" className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
              <p className="flex items-center gap-2 font-medium"><Pill tone="bad">Arrêté</Pill>{s.message}</p>
              <p className="text-[12px]">{IA_LAUNCH_HINT.replace(", puis relancez le backtest", ", puis cliquez sur Actualiser")} Adresse attendue : <span style={MONO}>{s.baseUrl}</span>.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8">
              <div>
                <InfoRow label="État"><span className="inline-flex flex-wrap justify-end gap-1.5"><Pill tone="ok">Joignable</Pill>
                  {s.consistent ? <Pill tone="ok">Cohérent avec le registre</Pill> : <Pill tone="warn">Incohérence</Pill>}</span></InfoRow>
                <InfoRow label="Adresse"><span style={MONO}>{s.baseUrl}</span></InfoRow>
                <InfoRow label="Démarré le">{dateTime(s.health?.startedAt)}</InfoRow>
                <InfoRow label="Modèle servi">{s.health?.model.name ?? "—"}</InfoRow>
                <InfoRow label="Variables">{s.health?.model.featureVersion ?? "—"}{s.variablesMatch != null && (s.variablesMatch ? " · identiques au back" : " · DIFFÉRENTES du back")}</InfoRow>
              </div>
              <div>
                <InfoRow label="Statut">{s.health?.status ? <span><Pill tone="explo">{s.health.status.code === "EXPLORATORY" ? "Exploratoire" : s.health.status.code}</Pill> <span className="text-[11px] text-muted-foreground">{s.health.status.label}</span></span> : "—"}</InfoRow>
                <InfoRow label="Empreinte de la fiche"><CopyHash value={s.health?.model.modelCardSha256} label="empreinte de la fiche" /></InfoRow>
                <InfoRow label="Registre">{s.registry ? (s.registry.found ? `modèle ${s.registry.modelId} « ${s.registry.name} »` : "absent du registre") : "—"}</InfoRow>
                <InfoRow label="Statut et joblib du registre">
                  {s.registry?.found ? `${s.registry.statusMatches ? "statut identique" : "statut différent"} · ${s.registry.joblibMatches ? "joblib identique" : "joblib différent"}` : "—"}
                </InfoRow>
              </div>
              {s.health?.status?.explanation && (
                <p className="lg:col-span-2 mt-3 rounded-lg bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">{s.health.status.explanation}</p>
              )}
              {s.message && <p className="lg:col-span-2 mt-2 text-[12px] text-muted-foreground">{s.message}</p>}
            </div>
          )}
      </div>
    </CardShell>
  );
}

/** Controles de parite : ils lisent les fichiers de la phase 5 et appellent le service, sans rien ecrire. */
function ControlsCard() {
  const [service, setService] = useState<{ busy: boolean; report?: IaParityReport; error?: string }>({ busy: false });
  const [engine, setEngine] = useState<{ busy: boolean; report?: IaBacktestParityReport; error?: string }>({ busy: false });

  const runService = async () => {
    setService({ busy: true });
    try { setService({ busy: false, report: await researchAdminApi.parityCheck() }); }
    catch (e) { setService({ busy: false, error: errorMessage(e) }); }
  };
  const runEngine = async () => {
    setEngine({ busy: true });
    try { setEngine({ busy: false, report: await researchAdminApi.backtestParity() }); }
    catch (e) { setEngine({ busy: false, error: errorMessage(e) }); }
  };

  return (
    <CardShell className="overflow-hidden">
      <CardHeader title="Contrôles de parité"
        text="Ils vérifient que l'application redonne exactement les décisions figées du test de la phase 5. Lecture seule : rien n'est enregistré. Le service IA doit être lancé." />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-5">
        <div className="rounded-lg border border-border/60 p-4 space-y-3">
          <div>
            <p className="text-[13px] font-semibold text-foreground">Contrôle de parité du service</p>
            <p className="text-[11px] text-muted-foreground">200 trades du test : variables calculées en Java contre le CSV exporté, probabilités du service contre les prédictions figées. Quelques secondes à une vingtaine.</p>
          </div>
          <Button size="sm" onClick={runService} disabled={service.busy}>
            {service.busy ? <Loader2 className="animate-spin" /> : <PlayCircle />}{service.busy ? "Contrôle en cours… (quelques secondes)" : "Contrôle de parité"}
          </Button>
          {service.error && <ErrorBanner message={service.error} />}
          {service.report && (
            <div className="text-[12px]">
              <p className="mb-1.5"><Pill tone={service.report.passed ? "ok" : "bad"}>{service.report.passed ? "Parité vérifiée" : "Écart trouvé"}</Pill></p>
              <InfoRow label="Trades contrôlés">{service.report.checked} / {service.report.principalBlock}</InfoRow>
              <InfoRow label="Variables comparées">{service.report.featureValuesCompared} · {service.report.featureMismatches} différence(s)</InfoRow>
              <InfoRow label="Décisions différentes">{service.report.decisionMismatches}</InfoRow>
              <InfoRow label="Probabilités identiques au bit près">{service.report.identicalProbabilities}</InfoRow>
              <InfoRow label="Écart maximal">{service.report.maxProbabilityGap.toExponential(2)}</InfoRow>
              <InfoRow label="Durée">{(service.report.durationMs / 1000).toFixed(1)} s</InfoRow>
              <p className="mt-2 text-muted-foreground">{service.report.conclusion}</p>
            </div>
          )}
        </div>
        <div className="rounded-lg border border-border/60 p-4 space-y-3">
          <div>
            <p className="text-[13px] font-semibold text-foreground">Parité du backtest filtré</p>
            <p className="text-[11px] text-muted-foreground">Moteur de backtest filtré sur XLK, EWJ, IEF et MCD, 6 stratégies, contre le jeu de données et les prédictions figées (sans le contrôle « un appel par entrée »). Quelques secondes à une vingtaine.</p>
          </div>
          <Button size="sm" onClick={runEngine} disabled={engine.busy}>
            {engine.busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />}{engine.busy ? "Contrôle en cours… (quelques secondes)" : "Parité du backtest"}
          </Button>
          {engine.error && <ErrorBanner message={engine.error} />}
          {engine.report && (
            <div className="text-[12px]">
              <p className="mb-1.5"><Pill tone={engine.report.passed ? "ok" : "bad"}>{engine.report.passed ? "Parité vérifiée" : "Écart trouvé"}</Pill></p>
              <InfoRow label="Trades sans filtre / lignes du jeu">{engine.report.engineTrades} / {engine.report.datasetRows}</InfoRow>
              <InfoRow label={`Entrées examinées depuis le ${engine.report.principalFrom}`}>{engine.report.principalExamined} / {engine.report.principalRows}</InfoRow>
              <InfoRow label="Décisions différentes">{engine.report.decisionMismatches}</InfoRow>
              <InfoRow label="Variables différentes">{engine.report.featureMismatches}</InfoRow>
              <InfoRow label="Écart maximal">{engine.report.maxProbabilityGap.toExponential(2)}</InfoRow>
              <InfoRow label="Par instrument">{engine.report.details.map((d) => `${d.symbol} ${d.principalExamined}`).join(" · ")}</InfoRow>
              <InfoRow label="Durée">{(engine.report.durationMs / 1000).toFixed(1)} s</InfoRow>
              <p className="mt-2 text-muted-foreground">{engine.report.conclusion}</p>
            </div>
          )}
        </div>
      </div>
    </CardShell>
  );
}

/** Registre : jeux de donnees et modeles enregistres (le statut « Exploratoire » vient du registre). */
function RegistryCard() {
  const datasets = useLoad(researchAdminApi.datasets);
  const models = useLoad(researchAdminApi.models);
  return (
    <CardShell className="overflow-hidden">
      <CardHeader title="Registre" text="Jeux de données et modèles enregistrés dans cette base. Les numéros dépendent de la base ; un modèle se reconnaît d'une machine à l'autre par l'empreinte de sa fiche." />
      <div className="p-5 space-y-5">
        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Modèles</h4>
          {models.error ? <ErrorBanner message={models.error} onRetry={models.reload} /> : !models.data ? <Skeleton className="h-20 w-full" /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-[12px]">
                <thead><tr className="text-[10px] uppercase tracking-widest text-muted-foreground text-left">
                  <th className="py-2 pr-3">Modèle</th><th className="py-2 px-3">Type</th><th className="py-2 px-3">Jeu de données</th>
                  <th className="py-2 px-3 text-right">Seuil</th><th className="py-2 px-3">Statut</th><th className="py-2 pl-3">Empreinte de la fiche</th>
                </tr></thead>
                <tbody className="divide-y divide-border/40">
                  {models.data.map((m) => (
                    <tr key={m.id} className="align-top">
                      <td className="py-2.5 pr-3"><div className="font-medium text-foreground">{m.name}</div><div className="text-[11px] text-muted-foreground">n° {m.id} · enregistré le {dateTime(m.registeredAt)}</div></td>
                      <td className="py-2.5 px-3 text-muted-foreground">{m.modelType}</td>
                      <td className="py-2.5 px-3 text-muted-foreground">{m.datasetName}</td>
                      <td className="py-2.5 px-3 text-right" style={MONO}>{m.threshold == null ? "—" : m.threshold.toFixed(4)}</td>
                      <td className="py-2.5 px-3 max-w-[360px]">
                        {m.status ? <Pill tone="explo">{m.status === "EXPLORATORY" ? "Exploratoire" : m.status}</Pill> : <span className="text-muted-foreground">—</span>}
                        {m.statusLabel && !m.statusNote && <p className="mt-1 text-[11px] font-medium text-foreground">{m.statusLabel}</p>}
                        {m.statusNote && <p className="mt-1 text-[11px] text-muted-foreground">{m.statusNote}</p>}
                      </td>
                      <td className="py-2.5 pl-3"><CopyHash value={m.modelCardSha256} label="empreinte de la fiche" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div>
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Jeux de données</h4>
          {datasets.error ? <ErrorBanner message={datasets.error} onRetry={datasets.reload} /> : !datasets.data ? <Skeleton className="h-20 w-full" /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-[12px]">
                <thead><tr className="text-[10px] uppercase tracking-widest text-muted-foreground text-left">
                  <th className="py-2 pr-3">Jeu</th><th className="py-2 px-3">Instantané</th><th className="py-2 px-3">Variables</th>
                  <th className="py-2 px-3 text-right">Lignes</th><th className="py-2 pl-3">Empreinte du CSV</th>
                </tr></thead>
                <tbody className="divide-y divide-border/40">
                  {datasets.data.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-3"><div className="font-medium text-foreground">{d.name}</div><div className="text-[11px] text-muted-foreground">n° {d.id}</div></td>
                      <td className="py-2.5 px-3 text-muted-foreground">{d.snapshotName}</td>
                      <td className="py-2.5 px-3 text-muted-foreground">{d.featureVersion}</td>
                      <td className="py-2.5 px-3 text-right" style={MONO}>{d.rows.toLocaleString("fr-FR")}</td>
                      <td className="py-2.5 pl-3"><CopyHash value={d.sha256} label="empreinte du CSV" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </CardShell>
  );
}

/** Instantanes figes et verification d'integrite (lecture seule : l'empreinte est recalculee, rien n'est corrige). */
function SnapshotsCard() {
  const { data, error, reload } = useLoad(researchAdminApi.snapshots);
  const [checks, setChecks] = useState<Record<number, { busy: boolean; result?: ResearchSnapshotIntegrity; error?: string }>>({});
  const check = async (id: number) => {
    setChecks((c) => ({ ...c, [id]: { busy: true } }));
    try {
      const result = await researchAdminApi.snapshotIntegrity(id);
      setChecks((c) => ({ ...c, [id]: { busy: false, result } }));
    } catch (e) {
      setChecks((c) => ({ ...c, [id]: { busy: false, error: errorMessage(e) } }));
    }
  };
  return (
    <CardShell className="overflow-hidden">
      <CardHeader title="Instantanés figés"
        text="Copies des barres de recherche à une date de coupure, qui ne changent plus : les jeux de données et les modèles en dépendent. La vérification recalcule l'empreinte (quelques secondes)." />
      <div className="p-5">
        {error ? <ErrorBanner message={error} onRetry={reload} /> : !data ? <Skeleton className="h-20 w-full" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-[12px]">
              <thead><tr className="text-[10px] uppercase tracking-widest text-muted-foreground text-left">
                <th className="py-2 pr-3">Instantané</th><th className="py-2 px-3">Coupure</th><th className="py-2 px-3 text-right">Instruments</th>
                <th className="py-2 px-3 text-right">Barres</th><th className="py-2 px-3">Empreinte</th><th className="py-2 pl-3">Intégrité</th>
              </tr></thead>
              <tbody className="divide-y divide-border/40">
                {data.map((s) => {
                  const c = checks[s.id];
                  return (
                    <tr key={s.id} className="align-top">
                      <td className="py-2.5 pr-3"><div className="font-medium text-foreground">{s.name}</div><div className="text-[11px] text-muted-foreground">n° {s.id} · créé le {dateTime(s.createdAt)}</div></td>
                      <td className="py-2.5 px-3" style={MONO}>{s.cutoffDate}</td>
                      <td className="py-2.5 px-3 text-right" style={MONO}>{s.instrumentCount}</td>
                      <td className="py-2.5 px-3 text-right" style={MONO}>{s.totalBars.toLocaleString("fr-FR")}</td>
                      <td className="py-2.5 px-3"><CopyHash value={s.sha256} label="empreinte de l'instantané" /></td>
                      <td className="py-2.5 pl-3">
                        {c?.result ? (
                          <div>
                            <Pill tone={c.result.intact ? "ok" : "bad"}>{c.result.intact ? "Intact" : "Modifié"}</Pill>
                            <div className="text-[11px] text-muted-foreground mt-1">{c.result.actualTotal.toLocaleString("fr-FR")} / {c.result.storedTotal.toLocaleString("fr-FR")} barres</div>
                            {c.result.differences.slice(0, 3).map((d) => <div key={d} className="text-[11px] text-red-700 dark:text-red-400">{d}</div>)}
                          </div>
                        ) : c?.error ? <span className="text-[11px] text-red-700 dark:text-red-400">{c.error}</span> : (
                          <Button variant="outline" size="sm" className={OUTLINE_DARK} onClick={() => check(s.id)} disabled={c?.busy}>
                            {c?.busy ? <Loader2 className="animate-spin" /> : <BrainCircuit />}{c?.busy ? "Vérification…" : "Vérifier l'intégrité"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </CardShell>
  );
}
