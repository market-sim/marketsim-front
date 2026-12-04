
import { useEffect, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, PieChart, Pie, Cell, Legend
} from "recharts";
import {
  scenariosApi,
  banksApi,
  stressRunsApi,
  stressSensitivityApi,
  type StressSensitivityView,
  type StressScenario,
  type SimulatedBank,
  type SimulatedBankPayload,
  type StressRun,
} from "../../api/endpoints";
import {
  Building2,
  AlertTriangle,
  Plus,
  Play,
  RefreshCw,
  Shield,
  Activity,
  History,
  CheckCircle,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { SectionHeader, CardShell, DISPLAY, MONO } from "../../shared/ui";
import StressHeatmap from "./StressHeatmap";
import StressCompare from "./StressCompare";
import StressAI from "./StressAI";
import StressCahier from "./StressCahier";
import StressCity from "./StressCity";

const initialBank: SimulatedBankPayload = {
  name: "Banque pédagogique",
  model: "CONVENTIONAL",
  constraintSet: "INTEREST_BOOK",
  cet1Capital: 120,
  rwa: 1000,
  hqla: 250,
  netOutflows30d: 200,
  availableStableFunding: 700,
  requiredStableFunding: 650,
  creditEad: 500,
  pd: 0.03,
  lgd: 0.45,
  bondBook: 300,
  modifiedDuration: 4,
  nplRatio: 0.04,
  profitShareBuffer: 80,
};

const numberFormat = (value: number) =>
  Number(value).toLocaleString("fr-TN", {
    maximumFractionDigits: 2,
  });

const percent = (value: number) => `${numberFormat(value)} %`;

const probability = (value: number) =>
  `${numberFormat(value * 100)} %`;

const verdictStyle: Record<string, string> = {
  PASS: "bg-emerald-50 text-emerald-700",
  WARN: "bg-amber-50 text-amber-700",
  FAIL: "bg-red-50 text-red-700",
};

function VerdictBadge({ verdict }: { verdict: string }) {
  const Icon =
    verdict === "PASS"
      ? CheckCircle
      : verdict === "WARN"
        ? AlertCircle
        : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
        verdictStyle[verdict] ?? "bg-gray-100 text-gray-700"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {verdict}
    </span>
  );
}

function Metric({
  label,
  hint,
  before,
  after,
}: {
  label: string;
  hint?: string;
  before: number;
  after: number;
}) {
  const degraded = after < before;

  return (
    <div className="rounded-xl border border-border/60 bg-white p-4">
      <p className="text-xs text-muted-foreground" title={hint}>{label}{hint ? <span className="ml-1 cursor-help text-blue-600">ⓘ</span> : null}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] text-muted-foreground">Avant</p>
          <p className="text-lg font-semibold" style={MONO}>
            {percent(before)}
          </p>
        </div>
        <div className="text-muted-foreground">→</div>
        <div>
          <p className="text-[10px] text-muted-foreground">Après</p>
          <p
            className={`text-lg font-semibold ${
              degraded ? "text-red-600" : "text-emerald-600"
            }`}
            style={MONO}
          >
            {percent(after)}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function StressPage() {
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "banks" | "simulation" | "city" | "matrix" | "compare" | "ai" | "cahier" | "history"
  >("dashboard");
  const [banks, setBanks] = useState<SimulatedBank[]>([]);
  const [scenarios, setScenarios] = useState<StressScenario[]>([]);
  const [history, setHistory] = useState<StressRun[]>([]);

  const [selectedBankId, setSelectedBankId] = useState<number | "">("");
  const [selectedScenarioId, setSelectedScenarioId] = useState<number | "">("");

  const [bankForm, setBankForm] =
    useState<SimulatedBankPayload>(initialBank);

  const [showBankForm, setShowBankForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creatingBank, setCreatingBank] = useState(false);
  const [running, setRunning] = useState(false);

  const [result, setResult] = useState<StressRun | null>(null);
  const [sensitivity, setSensitivity] = useState<StressSensitivityView | null>(null);
  const [analyzingSensitivity, setAnalyzingSensitivity] = useState(false);
  const [error, setError] = useState("");
  const [showAllHistory, setShowAllHistory] = useState(false);
  const historyLimit = showAllHistory ? history.length : 10;
  const [success, setSuccess] = useState("");
  // clearOnSelectionChange : le resultat affiche doit toujours correspondre a la selection
  useEffect(() => {
    setResult(null);
    setSensitivity(null);
  }, [selectedBankId, selectedScenarioId]);

  const selectedBank = banks.find(
    (bank) => bank.id === selectedBankId
  );

  const selectedScenario = scenarios.find(
    (scenario) => scenario.id === selectedScenarioId
  );

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [bankData, scenarioData, historyData] =
        await Promise.all([
          banksApi.list(),
          scenariosApi.list(),
          stressRunsApi.list(),
        ]);

      setBanks(bankData);
      setScenarios(scenarioData);
      setHistory(historyData);

      setSelectedBankId((current) =>
        current !== "" && bankData.some((b) => b.id === current)
          ? current
          : bankData[0]?.id ?? ""
      );

      setSelectedScenarioId((current) =>
        current !== "" &&
        scenarioData.some((s) => s.id === current)
          ? current
          : scenarioData[0]?.id ?? ""
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Erreur de chargement";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateBankField = <K extends keyof SimulatedBankPayload>(
    key: K,
    value: SimulatedBankPayload[K]
  ) => {
    setBankForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const createBank = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreatingBank(true);
    setError("");
    setSuccess("");

    try {
      const created = await banksApi.create(bankForm);

      setBanks((current) => [created, ...current]);
      setSelectedBankId(created.id ?? "");
      setShowBankForm(false);
      setSuccess("Banque simulée créée avec succès.");

      setBankForm(initialBank);
    } catch (err: any) {
      setError(
        err.response?.data?.message ??
        err.message ??
        "Impossible de créer la banque."
      );
    } finally {
      setCreatingBank(false);
    }
  };

  const deleteBank = async (bank: SimulatedBank) => {
    if (bank.id === undefined) return;

    const confirmed = window.confirm(
      `Supprimer la banque "${bank.name}" et toutes ses simulations associées ?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await banksApi.remove(bank.id);

      setBanks((current) =>
        current.filter((item) => item.id !== bank.id)
      );

      setHistory((current) =>
        current.filter((run) => run.bankId !== bank.id)
      );

      if (selectedBankId === bank.id) {
        setSelectedBankId("");
        setResult(null);
        setSensitivity(null);
      }

      setSuccess(`La banque "${bank.name}" a été supprimée.`);
    } catch (err: any) {
      setError(
        err.response?.data?.message ??
        err.message ??
        "Impossible de supprimer la banque."
      );
    }
  };
  const runStressTest = async () => {
    if (selectedBankId === "" || selectedScenarioId === "") {
      setError("Sélectionne une banque et un scénario.");
      return;
    }

    setRunning(true);
    setError("");
    setSuccess("");
    setResult(null);

    try {
      const run = await stressRunsApi.create({
        bankId: selectedBankId,
        scenarioId: selectedScenarioId,
      });

      setResult(run);
      setHistory((current) => [run, ...current]);
      setSuccess("Simulation exécutée et enregistrée.");
    } catch (err: any) {
      setError(
        err.response?.data?.message ??
        err.message ??
        "La simulation a échoué."
      );
    } finally {
      setRunning(false);
    }
  };

  const analyzeSensitivity = async () => {
    if (selectedBankId === "" || selectedScenarioId === "") {
      setError("Selectionne une banque et un scenario.");
      return;
    }

    setAnalyzingSensitivity(true);
    setError("");
    setSensitivity(null);

    try {
      const analysis = await stressSensitivityApi.analyze({
        bankId: selectedBankId,
        scenarioId: selectedScenarioId,
      });
      setSensitivity(analysis);
    } catch (err: any) {
      setError(
        err.response?.data?.message ??
        err.message ??
        "L'analyse de sensibilité a échoué."
      );
    } finally {
      setAnalyzingSensitivity(false);
    }
  };

  const dashboardRuns = Array.from(history.reduce((m, run) => { const k = `${run.bankId}-${run.scenarioId}`; const p = m.get(k); if (!p || run.id > p.id) m.set(k, run); return m; }, new Map<string, StressRun>()).values()).sort((a, b) => b.id - a.id);
  const totalRuns = dashboardRuns.length;
  const passCount = dashboardRuns.filter((run) => run.verdict === "PASS").length;
  const warnCount = dashboardRuns.filter((run) => run.verdict === "WARN").length;
  const failCount = dashboardRuns.filter((run) => run.verdict === "FAIL").length;
  const averageLoss = totalRuns
    ? dashboardRuns.reduce((sum, run) => sum + run.totalLoss, 0) / totalRuns
    : 0;
  const passRate = totalRuns ? (passCount / totalRuns) * 100 : 0;

  const verdictChartData = [
    { name: "PASS", value: passCount, color: "#10b981" },
    { name: "WARN", value: warnCount, color: "#f59e0b" },
    { name: "FAIL", value: failCount, color: "#ef4444" },
  ].filter((item) => item.value > 0);

  const recentChartData = [...dashboardRuns]
    .slice(0, 10)
    .reverse()
    .map((run, index) => ({
      label: `#${index + 1} ${run.bankName} · ${run.scenarioName}`,
      cet1Avant: run.cet1Before,
      cet1Apres: run.cet1After,
    }));

  const scenarioLossMap = dashboardRuns.reduce<Record<string, number>>((acc, run) => {
    acc[run.scenarioName] = (acc[run.scenarioName] ?? 0) + run.totalLoss;
    return acc;
  }, {});

  const lossChartData = Object.entries(scenarioLossMap)
    .map(([name, loss]) => ({
      name: name.length > 18 ? name.slice(0, 18) + "..." : name,
      loss: Number(loss.toFixed(2)),
    }))
    .sort((a, b) => b.loss - a.loss)
    .slice(0, 8);
  const severityColor: Record<string, string> = {
    EXTREME: "text-red-600",
    SEVERE: "text-orange-600",
    HIGH: "text-amber-600",
    MODERATE: "text-blue-600",
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3 py-20 text-muted-foreground">
        <RefreshCw className="h-5 w-5 animate-spin" />
        Chargement du module M7...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Messages */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Navigation des neuf onglets M7 */}
      <nav
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
        aria-label="Navigation du module Stress Testing"
      >
        {([
          { id: "dashboard", label: "Tableau de bord" },
          { id: "banks", label: "Banques" },
          { id: "simulation", label: "Simulation" },
          { id: "city", label: "Ville" },
          { id: "matrix", label: "Matrice" },
          { id: "compare", label: "Comparaison" },
          { id: "ai", label: "IA" },
          { id: "cahier", label: "Cahier" },
          { id: "history", label: "Historique" },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            className={`rounded-xl border px-3 py-3 text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                : "border-border bg-white text-muted-foreground hover:border-blue-300 hover:bg-blue-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      {activeTab === "dashboard" && (
      <>
      {/* Dashboard M7 */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold" style={DISPLAY}>Dashboard - Stress Testing</h2>
            <p className="text-xs text-muted-foreground">Indicateurs calculés sur le dernier résultat de chaque combinaison banque × scénario (historique réel)</p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            PEDAGOGICAL_V1
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { label: "Simulations réalisées", value: totalRuns, color: "text-blue-600" },
            { label: "Banques simulées", value: banks.length, color: "text-indigo-600" },
            { label: "Taux PASS", value: `${numberFormat(passRate)} %`, color: "text-emerald-600" },
            { label: "Perte moyenne", value: numberFormat(averageLoss), color: "text-red-600" },
          ].map((item) => (
            <CardShell key={item.label} className="p-4">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <p className={`mt-2 text-2xl font-bold ${item.color}`} style={MONO}>
                {item.value}
              </p>
            </CardShell>
          ))}
        </div>

        {history.length === 0 ? (
          <CardShell className="p-6 text-center text-sm text-muted-foreground">
            Le dashboard sera alimenté après les premières simulations enregistrées.
          </CardShell>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <CardShell className="p-4">
              <h3 className="mb-4 text-sm font-semibold" style={DISPLAY}>Évolution du ratio CET1</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={recentChartData} margin={{ top: 10, right: 20, left: 0, bottom: 75 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      interval={0}
                      angle={-35}
                      textAnchor="end"
                      height={95}
                      tick={{ fontSize: 10 }}
                    />
                    <YAxis unit=" %" fontSize={10} />
                    <Tooltip />
                    <Legend verticalAlign="top" />
                    <Bar dataKey="cet1Avant" name="CET1 avant" fill="#64748b" />
                    <Bar dataKey="cet1Apres" name="CET1 après" fill="#2563eb" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardShell>

            <CardShell className="p-4">
              <h3 className="mb-4 text-sm font-semibold" style={DISPLAY}>Répartition des verdicts</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={verdictChartData} dataKey="value" nameKey="name"
                      cx="50%" cy="48%" outerRadius={85} label>
                      {verdictChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 text-xs">
                <span className="text-emerald-600">PASS : {passCount}</span>
                <span className="text-amber-600">WARN : {warnCount}</span>
                <span className="text-red-600">FAIL : {failCount}</span>
              </div>
            </CardShell>

            <CardShell className="p-4 xl:col-span-2">
              <h3 className="mb-4 text-sm font-semibold" style={DISPLAY}>Pertes cumulées par scénario</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={lossChartData} margin={{ top: 8, right: 12, left: 8, bottom: 35 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-15} textAnchor="end" interval={0} fontSize={10} />
                    <YAxis fontSize={10} />
                    <Tooltip />
                    <Bar dataKey="loss" name="Pertes cumulées" fill="#6366f1" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">
                Les pertes sont additionnées par scénario sur les simulations enregistrées.
                Plusieurs exécutions d'un même scénario sont comptées séparément.
              </p>
            </CardShell>
          </div>
        )}
      </section>
      </>
      )}
      {activeTab === "banks" && (
      <>
      {/* Banques */}
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <SectionHeader title="Banques simulées" />
          <button
            onClick={() => setShowBankForm((value) => !value)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            {showBankForm ? "Fermer" : "Créer une banque"}
          </button>
        </div>

        {banks.length === 0 && (
          <div className="mb-4 rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
            Aucune banque simulée. Crée une banque pour commencer.
          </div>
        )}

        {banks.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {banks.map((bank) => (
              <div
                key={bank.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedBankId(bank.id ?? "")}
                className={`rounded-xl border p-4 text-left transition-all ${
                  selectedBankId === bank.id
                    ? "border-blue-500 bg-blue-50"
                    : "border-border/60 bg-white hover:border-blue-200"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-blue-600" />
                  <span className="font-semibold">{bank.name}</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {bank.model} · {bank.constraintSet}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  CET1 initial :{" "}
                  {percent((bank.cet1Capital / bank.rwa) * 100)}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteBank(bank);
                  }}
                  className="mt-3 rounded-lg border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  Supprimer
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Formulaire banque */}
        {showBankForm && (
          <CardShell className="mt-4 p-5">
            <h3
              className="mb-2 text-base font-semibold"
              style={DISPLAY}
            >
              Nouvelle banque simulée
            </h3>

            <p className="mb-4 text-xs text-muted-foreground">
              Les valeurs initiales sont des exemples pédagogiques.
              Modifie-les selon les paramètres de ta simulation.
            </p>

            <form onSubmit={createBank} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <label className="text-xs font-medium">
                  Nom de la banque
                  <input
                    required
                    value={bankForm.name}
                    onChange={(e) =>
                      updateBankField("name", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-border p-2 text-sm"
                  />
                </label>

                <label className="text-xs font-medium">
                  Modèle bancaire
                  <select
                    value={bankForm.model}
                    onChange={(e) =>
                      updateBankField(
                        "model",
                        e.target.value as SimulatedBankPayload["model"]
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border p-2 text-sm"
                  >
                    <option value="CONVENTIONAL">Conventionnel</option>
                    <option value="NON_CONVENTIONAL">Non conventionnel</option>
                  </select>
                </label>

                <label className="text-xs font-medium">
                  Jeu de contraintes
                  <select
                    value={bankForm.constraintSet}
                    onChange={(e) =>
                      updateBankField(
                        "constraintSet",
                        e.target.value as SimulatedBankPayload["constraintSet"]
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border p-2 text-sm"
                  >
                    <option value="INTEREST_BOOK">Interest Book</option>
                    <option value="PROFIT_SHARING">Partage des profits (Profit Sharing)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {(
                  [
                    ["cet1Capital", "Fonds propres de base (CET1)"],
                    ["rwa", "Actifs pondérés par le risque (RWA)"],
                    ["hqla", "Actifs liquides de haute qualité (HQLA)"],
                    ["netOutflows30d", "Sorties nettes de trésorerie à 30 jours"],
                    ["availableStableFunding", "Financement stable disponible (ASF)"],
                    ["requiredStableFunding", "Financement stable requis (RSF)"],
                    ["creditEad", "Exposition au moment du défaut (EAD)"],
                    ["pd", "Probabilité de défaut (PD, de 0 à 1)"],
                    ["lgd", "Perte en cas de défaut (LGD, de 0 à 1)"],
                    ["bondBook", "Portefeuille obligataire"],
                    ["modifiedDuration", "Duration modifiée"],
                    ["nplRatio", "Ratio de prêts non performants (NPL, de 0 à 1)"],
                    ["profitShareBuffer", "Réserve de partage des profits"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="text-xs font-medium">
                    {label}
                    <input
                      type="number"
                      step="any"
                      required
                      min="0"
                      value={bankForm[key]}
                      onChange={(e) =>
                        updateBankField(
                          key,
                          Number(e.target.value)
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-border p-2 text-sm"
                    />
                  </label>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creatingBank}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {creatingBank ? "Création..." : "Enregistrer la banque"}
                </button>
              </div>
            </form>
          </CardShell>
        )}
      </div>

      </>
      )}
      {activeTab === "simulation" && (
      <>
      {/* Scénarios */}
      <div>
        <SectionHeader title="Choisir un scénario de stress" />

        {scenarios.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
            Aucun scénario disponible dans le backend.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {scenarios.map((scenario) => (
              <button
                key={scenario.id}
                onClick={() =>
                  setSelectedScenarioId(scenario.id ?? "")
                }
                className={`rounded-xl border p-4 text-left transition-all ${
                  selectedScenarioId === scenario.id
                    ? "border-blue-500 bg-blue-50"
                    : "border-border/60 bg-white hover:border-blue-200"
                }`}
              >
                <div
                  className={`mb-1 text-[10px] font-semibold uppercase ${severityColor[scenario.severity]}`}
                >
                  {scenario.severity}
                </div>
                <p className="text-sm font-semibold">{scenario.name}</p>
                <p className="mt-2 text-[10px] text-muted-foreground">
                  PIB : {scenario.gdpShock}% · Crédit : {scenario.creditShock}%
                </p>
                <p className="text-[10px] text-muted-foreground">
                  Taux : {scenario.rateShock > 0 ? "+" : ""}
                  {scenario.rateShock} points
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Paramètres et lancement */}
      <CardShell className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Shield className="h-5 w-5 text-blue-600" />
          <h3 className="text-sm font-semibold" style={DISPLAY}>
            Configuration du stress test
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="text-xs font-medium">
            Banque sélectionnée
            <select
              value={selectedBankId}
              onChange={(e) =>
                setSelectedBankId(
                  e.target.value === "" ? "" : Number(e.target.value)
                )
              }
              className="mt-1 w-full rounded-lg border border-border p-3 text-sm"
            >
              <option value="">Choisir une banque</option>
              {banks.map((bank) => (
                <option key={bank.id} value={bank.id}>
                  {bank.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium">
            Scénario sélectionné
            <select
              value={selectedScenarioId}
              onChange={(e) =>
                setSelectedScenarioId(
                  e.target.value === "" ? "" : Number(e.target.value)
                )
              }
              className="mt-1 w-full rounded-lg border border-border p-3 text-sm"
            >
              <option value="">Choisir un scénario</option>
              {scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>
                  {scenario.name} ({scenario.severity})
                </option>
              ))}
            </select>
          </label>
        </div>

        {selectedBank && selectedScenario && (
          <div className="mt-4 rounded-lg bg-muted/30 p-4 text-xs">
            <p className="font-semibold">{selectedBank.name}</p>
            <p className="mt-1 text-muted-foreground">
              Scénario : {selectedScenario.name} ·
              Sévérité : {selectedScenario.severity}
            </p>
          </div>
        )}

        <button
          onClick={runStressTest}
          disabled={
            running ||
            selectedBankId === "" ||
            selectedScenarioId === ""
          }
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {running ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {running ? "Calcul en cours..." : "Exécuter le stress test"}
        </button>
      </CardShell>

      {/* Résultat réel */}
      {result && (
        <div className="space-y-4">
          <CardShell className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 p-5">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-blue-600" />
                <h3 className="text-sm font-semibold" style={DISPLAY}>
                  Résultats du stress test
                </h3>
              </div>
              <VerdictBadge verdict={result.verdict} />
            </div>

            <div className="grid grid-cols-1 gap-3 p-5 md:grid-cols-3">
              <Metric
                label="Ratio de fonds propres de base (CET1)"
                hint="Capital de meilleure qualite rapporte aux actifs ponderes par le risque : plus il est haut, plus la banque absorbe de pertes. Seuils du simulateur : FAIL sous 8 %, WARN sous 10 %."
                before={result.cet1Before}
                after={result.cet1After}
              />
              <Metric
                label="Ratio de couverture de liquidité à 30 jours (LCR)"
                hint="Liquidites disponibles (HQLA) face aux sorties nettes de tresorerie sur 30 jours. Seuils du simulateur : FAIL sous 100 %, WARN sous 110 %."
                before={result.lcrBefore}
                after={result.lcrAfter}
              />
              <Metric
                label="Ratio de financement stable à 1 an (NSFR)"
                hint="Financement stable disponible (ASF) face au financement stable requis (RSF) sur 1 an. Seuils du simulateur : FAIL sous 100 %, WARN sous 105 %."
                before={result.nsfrBefore}
                after={result.nsfrAfter}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 px-5 pb-5 md:grid-cols-2">
              <div className="rounded-xl bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">
                  Perte de crédit supplémentaire
                </p>
                <p className="mt-1 text-xl font-semibold text-red-600" style={MONO}>
                  {numberFormat(result.additionalCreditLoss)}
                </p>
              </div>

              <div className="rounded-xl bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">
                  Perte de taux
                </p>
                <p className="mt-1 text-xl font-semibold text-red-600" style={MONO}>
                  {numberFormat(result.rateLoss)}
                </p>
              </div>

              <div className="rounded-xl bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">
                  Perte de marge
                </p>
                <p className="mt-1 text-xl font-semibold" style={MONO}>
                  {numberFormat(result.marginLoss)}
                </p>
              </div>

              <div className="rounded-xl bg-red-50 p-4">
                <p className="text-xs text-red-700">
                  Perte totale
                </p>
                <p className="mt-1 text-xl font-bold text-red-700" style={MONO}>
                  {numberFormat(result.totalLoss)}
                </p>
              </div>
            </div>

            <div className="border-t border-border/60 p-5">
              <h4 className="mb-2 text-sm font-semibold">
                Explication du moteur
              </h4>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {result.explanation}
              </p>
              <p className="mt-3 text-[10px] text-muted-foreground">
                Moteur : {result.formulaVersion} ·
                Jeu de contraintes : {result.constraintSet}
              </p>
            </div>
          </CardShell>

          <CardShell className="p-5">
            <h3 className="mb-4 text-sm font-semibold" style={DISPLAY}>
              Évolution du risque de crédit
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">PD avant / après</p>
                <p className="mt-1 font-semibold" style={MONO}>
                  {probability(result.pdBefore)} → {probability(result.pdAfter)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">LGD avant / après</p>
                <p className="mt-1 font-semibold" style={MONO}>
                  {probability(result.lgdBefore)} → {probability(result.lgdAfter)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Capital après stress</p>
                <p className="mt-1 font-semibold" style={MONO}>
                  {numberFormat(result.capitalAfter)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Actifs pondérés (RWA) après stress</p>
                <p className="mt-1 font-semibold" style={MONO}>
                  {numberFormat(result.rwaAfter)}
                </p>
              </div>
            </div>
          </CardShell>
        </div>
      )}

      </>
      )}
      {activeTab === "city" && (
      <>
      <StressCity banks={banks} scenarios={scenarios} history={history} />
      </>
      )}
      {activeTab === "cahier" && (
              <StressCahier />
      )}
      {activeTab === "ai" && (
              <StressAI banks={banks} scenarios={scenarios} history={history} />
      )}
      {activeTab === "compare" && (
              <StressCompare banks={banks} scenarios={scenarios} history={history} />
      )}
      {activeTab === "matrix" && (
              <StressHeatmap banks={banks} scenarios={scenarios} history={history} onNewRun={(run) => setHistory((current) => [run, ...current])} />
      )}
      {activeTab === "simulation" && (
      <>
      {/* Analyse de sensibilite */}
      <CardShell className="overflow-hidden">
        <div className="border-b border-border/60 p-5">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-600" />
            <h3 className="text-sm font-semibold" style={DISPLAY}>
              Analyse de sensibilité au risque de crédit
            </h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Mesure l'effet de cinq niveaux de choc de credit sur les pertes,
            le capital et les ratios prudentiels. Les autres hypotheses
            du scenario restent constantes.
          </p>
          <button
            onClick={analyzeSensitivity}
            disabled={
              analyzingSensitivity ||
              selectedBankId === "" ||
              selectedScenarioId === ""
            }
            className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {analyzingSensitivity ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Activity className="h-4 w-4" />
            )}
            {analyzingSensitivity
              ? "Analyse en cours..."
              : "Lancer l'analyse de sensibilité"}
          </button>
        </div>

        {sensitivity && (
          <div className="space-y-4 p-5">
            <div>
              <p className="text-sm font-semibold">{sensitivity.bankName}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Scenario : {sensitivity.scenarioName} ·
                Moteur : {sensitivity.formulaVersion}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-left text-muted-foreground">
                    <th className="px-3 py-3">Choc credit</th>
                    <th className="px-3 py-3 text-right">PD apres</th>
                    <th className="px-3 py-3 text-right">Perte credit</th>
                    <th className="px-3 py-3 text-right">Perte totale</th>
                    <th className="px-3 py-3 text-right">Capital apres</th>
                    <th className="px-3 py-3 text-right">CET1 apres</th>
                    <th className="px-3 py-3 text-right">LCR apres</th>
                    <th className="px-3 py-3 text-right">NSFR apres</th>
                    <th className="px-3 py-3 text-right">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {sensitivity.points.map((point) => (
                    <tr key={point.creditShock} className="hover:bg-muted/10">
                      <td className="px-3 py-3 font-semibold" style={MONO}>
                        {point.creditShock}%
                      </td>
                      <td className="px-3 py-3 text-right" style={MONO}>
                        {probability(point.pdAfter)}
                      </td>
                      <td className="px-3 py-3 text-right" style={MONO}>
                        {numberFormat(point.additionalCreditLoss)}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-red-600" style={MONO}>
                        {numberFormat(point.totalLoss)}
                      </td>
                      <td className="px-3 py-3 text-right" style={MONO}>
                        {numberFormat(point.capitalAfter)}
                      </td>
                      <td className="px-3 py-3 text-right" style={MONO}>
                        {percent(point.cet1After)}
                      </td>
                      <td className="px-3 py-3 text-right" style={MONO}>
                        {percent(point.lcrAfter)}
                      </td>
                      <td className="px-3 py-3 text-right" style={MONO}>
                        {percent(point.nsfrAfter)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <VerdictBadge verdict={point.verdict} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-muted/30 p-4">
              <h4 className="mb-3 text-xs font-semibold">
                Evolution de la perte totale
              </h4>
              <div className="space-y-3">
                {sensitivity.points.map((point) => {
                  const maxLoss = Math.max(
                    ...sensitivity.points.map((item) => item.totalLoss),
                    1
                  );
                  const width = Math.max(
                    0,
                    Math.min(100, (point.totalLoss / maxLoss) * 100)
                  );

                  return (
                    <div key={point.creditShock}>
                      <div className="mb-1 flex justify-between gap-3 text-xs">
                        <span>Choc {point.creditShock}%</span>
                        <span className="font-semibold" style={MONO}>
                          {numberFormat(point.totalLoss)}
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-gray-200">
                        <div
                          className="h-full rounded-full bg-indigo-600"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Analyse indicative : seuls les chocs de credit varient
              (0%, -10%, -20%, -30%, -40%). Ces calculs ne sont pas
              ajoutes a l'historique des simulations.
            </p>
          </div>
        )}
      </CardShell>

      </>
      )}
      {activeTab === "history" && (
      <>
      {/* Historique */}
      <CardShell className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold" style={DISPLAY}>
              Historique des simulations
            </h3>
          </div>
          <button
            onClick={loadData}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
            title="Actualiser"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        {history.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">
            Aucune simulation enregistrée pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px]">
              <thead>
                <tr className="bg-muted/20 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">Banque</th>
                  <th className="px-5 py-3">Scénario</th>
                  <th className="px-5 py-3 text-right">Perte totale</th>
                  <th className="px-5 py-3 text-right">CET1 après</th>
                  <th className="px-5 py-3 text-right">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {history.slice(0, historyLimit).map((run) => (
                  <tr key={run.id} className="text-sm hover:bg-muted/10">
                    <td className="px-5 py-3">{run.bankName}</td>
                    <td className="px-5 py-3">{run.scenarioName}</td>
                    <td className="px-5 py-3 text-right" style={MONO}>
                      {numberFormat(run.totalLoss)}
                    </td>
                    <td className="px-5 py-3 text-right" style={MONO}>
                      {percent(run.cet1After)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <VerdictBadge verdict={run.verdict} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
              {history.length > 10 && (
                <div className="flex justify-center p-3">
                  <button
                    onClick={() => setShowAllHistory((v) => !v)}
                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                  >
                    {showAllHistory ? "Réduire" : `Afficher tout (${history.length})`}
                  </button>
                </div>
              )}
          </div>
        )}
      </CardShell>

      </>
      )}
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        PEDAGOGICAL_V1 : les seuils et paramètres sont des hypothèses
        pédagogiques internes au simulateur. Ils ne constituent pas
        des seuils réglementaires officiels de la BCT ou de Bâle.
      </p>
    </div>
  );
}
