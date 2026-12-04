import { useMemo, useState } from "react";
import type { SimulatedBank, StressRun, StressScenario } from "../../api/endpoints";
import { SectionHeader } from "../../shared/ui";
import rawModel from "./model.json";

type Model = {
  version: string;
  description: string;
  classes: string[];
  features: string[];
  accuracy_test: number;
  n_train: number;
  n_test: number;
  importances: Record<string, number>;
  tree: {
    left: number[];
    right: number[];
    feature: number[];
    threshold: number[];
    value: number[][];
  };
};

const M = rawModel as unknown as Model;

const MULT: Record<string, number> = { MODERATE: 1, HIGH: 1.25, SEVERE: 1.5, EXTREME: 2 };

const FEATURE_LABELS: Record<string, string> = {
  cet1_ratio_avant: "Ratio de fonds propres de base (CET1) initial",
  lcr_avant: "Ratio de liquidité à 30 jours (LCR) initial",
  nsfr_avant: "Ratio de financement stable (NSFR) initial",
  pd: "Probabilité de défaut (PD)",
  lgd: "Perte en cas de défaut (LGD)",
  ead_sur_rwa: "Exposition au défaut (EAD) rapportée aux actifs pondérés",
  sensibilite_taux: "Sensibilité du portefeuille obligataire aux taux",
  reserve_sur_rwa: "Réserve de partage des profits rapportée aux actifs pondérés",
  partage_profits: "Jeu de contraintes Partage des profits",
  choc_pib: "Choc sur le PIB du scénario",
  choc_taux: "Choc sur les taux du scénario",
  choc_credit: "Choc sur le crédit du scénario",
  multiplicateur_severite: "Multiplicateur de sévérité du scénario",
};

const VERDICT_STYLE: Record<string, string> = {
  PASS: "!bg-emerald-200 !text-emerald-950 !border-emerald-500",
  WARN: "!bg-amber-200 !text-amber-950 !border-amber-500",
  FAIL: "!bg-red-200 !text-red-950 !border-red-500",
};
const BAR_COLOR: Record<string, string> = {
  PASS: "bg-emerald-500",
  WARN: "bg-amber-500",
  FAIL: "bg-red-500",
};

const fmt = (n: number) => n.toFixed(2).replace(".", ",");

function predict(row: number[]): Record<string, number> {
  const t = M.tree;
  let i = 0;
  while (t.left[i] !== -1) {
    i = row[t.feature[i]] <= t.threshold[i] ? t.left[i] : t.right[i];
  }
  const counts = t.value[i];
  const total = counts.reduce((a, b) => a + b, 0) || 1;
  const out: Record<string, number> = {};
  M.classes.forEach((c, k) => {
    out[c] = counts[k] / total;
  });
  return out;
}

type Props = {
  banks: SimulatedBank[];
  scenarios: StressScenario[];
  history: StressRun[];
};

export default function StressAI({ banks, scenarios, history }: Props) {
  const validBanks = banks.filter((b) => b.id !== undefined);
  const validScenarios = scenarios.filter((s) => s.id !== undefined);

  const [bankId, setBankId] = useState<number | "">("");
  const [scenarioId, setScenarioId] = useState<number | "">("");
  const [ovCet1, setOvCet1] = useState<number | null>(null);
  const [ovLcr, setOvLcr] = useState<number | null>(null);
  const [ovNsfr, setOvNsfr] = useState<number | null>(null);
  const [ovPd, setOvPd] = useState<number | null>(null);

  const bank = validBanks.find((b) => b.id === bankId);
  const scenario = validScenarios.find((s) => s.id === scenarioId);

  const resetOverrides = () => {
    setOvCet1(null);
    setOvLcr(null);
    setOvNsfr(null);
    setOvPd(null);
  };

  const base = useMemo(() => {
    if (!bank) return null;
    return {
      cet1: (bank.cet1Capital * 100) / bank.rwa,
      lcr: (bank.hqla * 100) / bank.netOutflows30d,
      nsfr: (bank.availableStableFunding * 100) / bank.requiredStableFunding,
      pd: bank.pd,
    };
  }, [bank]);

  const latestReal = useMemo(() => {
    if (bankId === "" || scenarioId === "") return undefined;
    let best: StressRun | undefined;
    for (const r of history) {
      if (r.bankId === bankId && r.scenarioId === scenarioId && (!best || r.id > best.id)) best = r;
    }
    return best;
  }, [history, bankId, scenarioId]);

  const result = useMemo(() => {
    if (!bank || !scenario || !base) return null;
    const cet1 = ovCet1 ?? base.cet1;
    const lcr = ovLcr ?? base.lcr;
    const nsfr = ovNsfr ?? base.nsfr;
    const pd = ovPd ?? base.pd;
    const row = [
      cet1,
      lcr,
      nsfr,
      pd,
      bank.lgd,
      bank.creditEad / bank.rwa,
      ((bank.modifiedDuration * bank.bondBook) / bank.rwa) * 100,
      (bank.profitShareBuffer / bank.rwa) * 100,
      bank.constraintSet === "PROFIT_SHARING" ? 1 : 0,
      scenario.gdpShock,
      scenario.rateShock,
      scenario.creditShock,
      MULT[scenario.severity] ?? 1,
    ];
    const probs = predict(row);
    const verdict = Object.keys(probs).sort((a, b) => probs[b] - probs[a])[0];
    return { probs, verdict, cet1, lcr, nsfr, pd };
  }, [bank, scenario, base, ovCet1, ovLcr, ovNsfr, ovPd]);

  const modified = ovCet1 !== null || ovLcr !== null || ovNsfr !== null || ovPd !== null;
  const selectClass = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm";

  const topImportances = Object.entries(M.importances)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    onChange: (v: number) => void,
    unit: string
  ) => (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span>{label}</span>
        <b>{fmt(value)}{unit}</b>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </div>
  );

  return (
    <div className="mt-6">
      <SectionHeader title="Prédiction par intelligence artificielle et analyse « et si ? »" />
      <div className="rounded-xl border border-border bg-card p-5">
        <p className="mb-4 text-xs text-muted-foreground">
          Modèle {M.version} : arbre de décision entraîné à imiter le moteur déterministe PEDAGOGICAL_V1 sur {M.n_train + M.n_test} banques simulées. Précision mesurée sur {M.n_test} banques jamais vues : <b>{fmt(M.accuracy_test * 100)} %</b>. Le moteur de calcul reste la référence.
        </p>

        <div className="mb-4 grid gap-3 md:grid-cols-2">
          <select
            className={selectClass}
            value={bankId}
            onChange={(e) => {
              setBankId(e.target.value === "" ? "" : Number(e.target.value));
              resetOverrides();
            }}
          >
            <option value="">Choisir une banque</option>
            {validBanks.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select
            className={selectClass}
            value={scenarioId}
            onChange={(e) => setScenarioId(e.target.value === "" ? "" : Number(e.target.value))}
          >
            <option value="">Choisir un scénario</option>
            {validScenarios.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.severity})</option>
            ))}
          </select>
        </div>

        {!result || !base ? (
          <p className="text-sm text-muted-foreground">Choisis une banque et un scénario pour obtenir une prédiction.</p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4 rounded-lg border border-border p-4">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">Curseurs « et si ? »</div>
                {modified && (
                  <button onClick={resetOverrides} className="text-xs font-medium text-blue-600 hover:underline">
                    Revenir aux valeurs de la banque
                  </button>
                )}
              </div>
              {slider("Ratio de fonds propres de base (CET1) initial", result.cet1, 3, 25, 0.1, setOvCet1, " %")}
              {slider("Ratio de liquidité à 30 jours (LCR) initial", result.lcr, 50, 300, 1, setOvLcr, " %")}
              {slider("Ratio de financement stable (NSFR) initial", result.nsfr, 70, 200, 1, setOvNsfr, " %")}
              {slider("Probabilité de défaut (PD)", result.pd, 0.01, 0.1, 0.005, setOvPd, "")}
              <p className="text-xs text-muted-foreground">
                Les curseurs modifient seulement la prédiction. La banque enregistrée et l’historique ne changent pas.
              </p>
            </div>

            <div className="space-y-4 rounded-lg border border-border p-4">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">Verdict prédit par l’IA</div>
                <span className={`rounded-full border px-3 py-1 text-sm font-bold ${VERDICT_STYLE[result.verdict] ?? ""}`}>
                  {result.verdict}
                </span>
              </div>
              <div className="space-y-2">
                <p className="mb-2 text-xs text-muted-foreground">Part des cas d’entraînement similaires ayant ce verdict (fréquence observée dans une feuille de l’arbre, pas une confiance statistique).</p>
                {["PASS", "WARN", "FAIL"].map((k) => {
                  const p = result.probs[k] ?? 0;
                  return (
                    <div key={k}>
                      <div className="flex justify-between text-xs">
                        <span>{k}</span>
                        <b>{fmt(p * 100)} %</b>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded bg-muted">
                        <div className={`h-2 ${BAR_COLOR[k]}`} style={{ width: `${p * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-lg bg-muted/30 p-3 text-xs">
                {latestReal ? (
                  <>
                    Dernier résultat réel du moteur pour cette combinaison : <b>{latestReal.verdict}</b>.{" "}
                    {modified
                      ? "Les curseurs ont été modifiés, l’écart avec le moteur est donc normal."
                      : latestReal.verdict === result.verdict
                      ? "La prédiction concorde avec le moteur."
                      : "La prédiction diffère du moteur : le modèle se trompe dans environ 9 % des cas, surtout près des seuils."}
                  </>
                ) : (
                  "Cette combinaison n’a pas encore été simulée par le moteur."
                )}
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 rounded-lg border border-border p-4">
          <div className="mb-2 text-sm font-semibold">Facteurs qui pèsent le plus dans la décision du modèle</div>
          <div className="space-y-1">
            {topImportances.map(([name, v]) => (
              <div key={name} className="flex items-center gap-3 text-xs">
                <div className="w-72 shrink-0">{FEATURE_LABELS[name] ?? name}</div>
                <div className="h-2 flex-1 overflow-hidden rounded bg-muted">
                  <div className="h-2 bg-blue-600" style={{ width: `${v * 100}%` }} />
                </div>
                <div className="w-14 text-right">{fmt(v * 100)} %</div>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          Limites : le modèle n’a aucune donnée réelle derrière lui. Il n’est fiable que pour des banques proches de celles qu’il a vues à l’entraînement, et il se trompe davantage sur WARN, la zone frontière entre PASS et FAIL. Les classes d’entraînement sont déséquilibrées (beaucoup plus de FAIL), donc la précision globale est à lire avec prudence. Les seuils restent pédagogiques, non réglementaires.
        </p>
      </div>
    </div>
  );
}