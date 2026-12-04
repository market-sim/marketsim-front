import { useMemo, useState } from "react";
import {
  stressRunsApi,
  type SimulatedBank,
  type StressRun,
  type StressScenario,
} from "../../api/endpoints";
import { SectionHeader } from "../../shared/ui";

type Props = {
  banks: SimulatedBank[];
  scenarios: StressScenario[];
  history: StressRun[];
  onNewRun: (run: StressRun) => void;
};

const CELL_STYLE: Record<string, string> = {
  PASS: "!bg-emerald-200 !text-emerald-950 !border-emerald-500",
  WARN: "!bg-amber-200 !text-amber-950 !border-amber-500",
  FAIL: "!bg-red-200 !text-red-950 !border-red-500",
};

const fmt = (n: number) => n.toFixed(2).replace(".", ",");

export default function StressHeatmap({ banks, scenarios, history, onNewRun }: Props) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState("");

  const validBanks = banks.filter((b) => b.id !== undefined);
  const validScenarios = scenarios.filter((s) => s.id !== undefined);

  const latest = useMemo(() => {
    const map = new Map<string, StressRun>();
    for (const run of history) {
      const key = `${run.bankId}-${run.scenarioId}`;
      const prev = map.get(key);
      if (!prev || run.id > prev.id) map.set(key, run);
    }
    return map;
  }, [history]);

  const missing = useMemo(() => {
    const list: { bankId: number; scenarioId: number }[] = [];
    for (const b of validBanks) {
      for (const s of validScenarios) {
        if (!latest.has(`${b.id}-${s.id}`)) {
          list.push({ bankId: b.id as number, scenarioId: s.id as number });
        }
      }
    }
    return list;
  }, [validBanks, validScenarios, latest]);

  const runMissing = async () => {
    if (running || missing.length === 0) return;
    setRunning(true);
    setError("");
    setProgress({ done: 0, total: missing.length });
    let done = 0;
    for (const pair of missing) {
      try {
        const run = await stressRunsApi.create(pair);
        onNewRun(run);
      } catch (err: any) {
        setError(
          err.response?.data?.message ?? err.message ?? "Une simulation a échoué."
        );
      }
      done += 1;
      setProgress({ done, total: missing.length });
    }
    setRunning(false);
  };

  const selected = selectedKey ? latest.get(selectedKey) : undefined;
  const totalCells = validBanks.length * validScenarios.length;

  return (
    <div className="mt-6">
      <SectionHeader title="Matrice de résilience : banques × scénarios" />
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Dernier résultat de chaque combinaison ({totalCells - missing.length}/{totalCells} simulées). Clique sur une case pour le détail.
          </p>
          <button
            onClick={runMissing}
            disabled={running || missing.length === 0}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {running
              ? `Simulation ${progress.done}/${progress.total}...`
              : missing.length === 0
              ? "Toutes les combinaisons sont simulées"
              : `Simuler les ${missing.length} combinaisons manquantes`}
          </button>
        </div>

        {running && (
          <div className="mb-4 h-2 w-full overflow-hidden rounded bg-muted">
            <div
              className="h-2 bg-blue-600 transition-all"
              style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }}
            />
          </div>
        )}
        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-2 text-sm">
            <thead>
              <tr>
                <th className="text-left text-xs font-semibold uppercase text-muted-foreground">Banque</th>
                {validScenarios.map((s) => (
                  <th key={s.id} className="text-center text-xs font-semibold text-muted-foreground">
                    <div>{s.name}</div>
                    <div className="font-normal">{s.severity}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {validBanks.map((b) => (
                <tr key={b.id}>
                  <td className="pr-2 align-middle">
                    <div className="font-semibold">{b.name}</div>
                    <div className="text-xs text-muted-foreground">{b.constraintSet}</div>
                  </td>
                  {validScenarios.map((s) => {
                    const key = `${b.id}-${s.id}`;
                    const run = latest.get(key);
                    if (!run) {
                      return (
                        <td key={key} className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                          Non simulé
                        </td>
                      );
                    }
                    return (
                      <td
                        key={key}
                        onClick={() => setSelectedKey(key)}
                        className={`cursor-pointer rounded-lg border p-3 text-center transition hover:scale-[1.03] ${CELL_STYLE[run.verdict] ?? ""} ${selectedKey === key ? "ring-2 ring-blue-600" : ""}`}
                      >
                        <div className="font-bold">{run.verdict}</div>
                        <div className="text-xs">CET1 {fmt(run.cet1After)} %</div>
                        <div className="text-xs">Perte {fmt(run.totalLoss)}</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selected && (
          <div className="mt-4 rounded-lg border border-border bg-muted/30 p-4 text-sm">
            <div className="mb-2 font-semibold">
              {selected.bankName} · {selected.scenarioName} · {selected.verdict}
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div>CET1 : {fmt(selected.cet1Before)} % → <b>{fmt(selected.cet1After)} %</b></div>
              <div>LCR : {fmt(selected.lcrBefore)} % → <b>{fmt(selected.lcrAfter)} %</b></div>
              <div>NSFR : {fmt(selected.nsfrBefore)} % → <b>{fmt(selected.nsfrAfter)} %</b></div>
              <div>Perte de crédit : {fmt(selected.additionalCreditLoss)}</div>
              <div>Perte de taux : {fmt(selected.rateLoss)}</div>
              <div>Perte de marge : {fmt(selected.marginLoss)}</div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{selected.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}