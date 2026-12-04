import { useMemo, useState } from "react";
import type { SimulatedBank, StressRun, StressScenario } from "../../api/endpoints";
import { SectionHeader } from "../../shared/ui";

type Props = {
  banks: SimulatedBank[];
  scenarios: StressScenario[];
  history: StressRun[];
};

const VERDICT_STYLE: Record<string, string> = {
  PASS: "!bg-emerald-200 !text-emerald-950 !border-emerald-500",
  WARN: "!bg-amber-200 !text-amber-950 !border-amber-500",
  FAIL: "!bg-red-200 !text-red-950 !border-red-500",
};

const fmt = (n: number) => n.toFixed(2).replace(".", ",");

function Column({ run, best }: { run: StressRun | undefined; best: boolean }) {
  if (!run) {
    return (
      <div className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
        Combinaison non simulée. Utilise la matrice ou « Exécuter le stress test ».
      </div>
    );
  }
  return (
    <div className={`rounded-xl border p-5 ${best ? "ring-2 ring-emerald-500" : ""}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="font-semibold">{run.bankName}</div>
          <div className="text-xs text-muted-foreground">{run.constraintSet}</div>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-bold ${VERDICT_STYLE[run.verdict] ?? ""}`}>
          {run.verdict}
        </span>
      </div>
      <div className="space-y-2 text-sm">
        <div>CET1 : {fmt(run.cet1Before)} % → <b>{fmt(run.cet1After)} %</b></div>
        <div>LCR : {fmt(run.lcrBefore)} % → <b>{fmt(run.lcrAfter)} %</b></div>
        <div>NSFR : {fmt(run.nsfrBefore)} % → <b>{fmt(run.nsfrAfter)} %</b></div>
        <hr className="my-2 border-border" />
        <div>Perte de crédit : {fmt(run.additionalCreditLoss)}</div>
        <div>Perte de taux : {fmt(run.rateLoss)}</div>
        <div>Perte de marge : {fmt(run.marginLoss)}</div>
        <div className="font-semibold">Perte totale : {fmt(run.totalLoss)}</div>
      </div>
      {best && <div className="mt-3 text-xs font-semibold text-emerald-700">Banque la plus résistante (CET1 après le plus haut)</div>}
    </div>
  );
}

export default function StressCompare({ banks, scenarios, history }: Props) {
  const validBanks = banks.filter((b) => b.id !== undefined);
  const validScenarios = scenarios.filter((s) => s.id !== undefined);

  const [bankA, setBankA] = useState<number | "">("");
  const [bankB, setBankB] = useState<number | "">("");
  const [scenarioId, setScenarioId] = useState<number | "">("");

  const latest = useMemo(() => {
    const map = new Map<string, StressRun>();
    for (const run of history) {
      const key = `${run.bankId}-${run.scenarioId}`;
      const prev = map.get(key);
      if (!prev || run.id > prev.id) map.set(key, run);
    }
    return map;
  }, [history]);

  const runA = bankA !== "" && scenarioId !== "" ? latest.get(`${bankA}-${scenarioId}`) : undefined;
  const runB = bankB !== "" && scenarioId !== "" ? latest.get(`${bankB}-${scenarioId}`) : undefined;
  const ready = bankA !== "" && bankB !== "" && scenarioId !== "";
  const bestA = !!runA && !!runB && runA.cet1After > runB.cet1After;
  const bestB = !!runA && !!runB && runB.cet1After > runA.cet1After;

  const selectClass = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm";

  return (
    <div className="mt-6">
      <SectionHeader title="Comparaison de deux banques sous un même scénario" />
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          <select className={selectClass} value={bankA} onChange={(e) => setBankA(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Banque A</option>
            {validBanks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className={selectClass} value={bankB} onChange={(e) => setBankB(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Banque B</option>
            {validBanks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className={selectClass} value={scenarioId} onChange={(e) => setScenarioId(e.target.value === "" ? "" : Number(e.target.value))}>
            <option value="">Scénario</option>
            {validScenarios.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.severity})</option>)}
          </select>
        </div>
        {!ready ? (
          <p className="text-sm text-muted-foreground">Choisis deux banques et un scénario pour les comparer.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <Column run={runA} best={bestA} />
            <Column run={runB} best={bestB} />
          </div>
        )}
      </div>
    </div>
  );
}