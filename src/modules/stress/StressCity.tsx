import { useMemo, useState } from "react";
import type { SimulatedBank, StressRun, StressScenario } from "../../api/endpoints";
import { SectionHeader } from "../../shared/ui";

type Props = {
  banks: SimulatedBank[];
  scenarios: StressScenario[];
  history: StressRun[];
};

const COLORS: Record<string, string> = { PASS: "#10b981", WARN: "#f59e0b", FAIL: "#ef4444" };

const SKY: Record<string, { top: string; bottom: string; label: string }> = {
  EXTREME: { top: "#3b0a0a", bottom: "#7f1d1d", label: "Orage" },
  SEVERE: { top: "#374151", bottom: "#9ca3af", label: "Ciel couvert" },
  HIGH: { top: "#4c1d95", bottom: "#fb923c", label: "Crépuscule" },
  MODERATE: { top: "#fde68a", bottom: "#fef3c7", label: "Ciel voilé" },
};

const fmt = (n: number) => n.toFixed(2).replace(".", ",");

export default function StressCity({ banks, scenarios, history }: Props) {
  const validBanks = banks.filter((b) => b.id !== undefined);
  const validScenarios = scenarios.filter((s) => s.id !== undefined);
  const [scenarioId, setScenarioId] = useState<number | null>(null);
  const [selectedBank, setSelectedBank] = useState<number | null>(null);

  const scenario = validScenarios.find((s) => s.id === (scenarioId ?? validScenarios[0]?.id));

  const latest = useMemo(() => {
    const map = new Map<string, StressRun>();
    for (const r of history) {
      const k = `${r.bankId}-${r.scenarioId}`;
      const p = map.get(k);
      if (!p || r.id > p.id) map.set(k, r);
    }
    return map;
  }, [history]);

  if (!scenario || validBanks.length === 0) return null;

  const sky = SKY[scenario.severity] ?? SKY.MODERATE;
  const dark = scenario.severity === "EXTREME" || scenario.severity === "HIGH" || scenario.severity === "SEVERE";
  const W = 900;
  const H = 380;
  const groundY = 330;
  const LEFT = 130;
  const slot = (W - LEFT) / validBanks.length;
  const bw = Math.min(110, slot * 0.6);
  const maxH = 250;
  const hOf = (cet1: number) => Math.max(40, Math.min(maxH, (cet1 / 20) * maxH));

  const selRun = selectedBank !== null ? latest.get(`${selectedBank}-${scenario.id}`) : undefined;
  const selBankObj = validBanks.find((b) => b.id === selectedBank);

  return (
    <div className="mt-6">
      <SectionHeader title="Ville financière : la résistance des banques sous crise" />
      <style>{`
        @keyframes cityShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-2px)}75%{transform:translateX(2px)}}
        .city-shake{animation:cityShake .35s infinite}
        @keyframes cityRain{from{transform:translateY(-20px)}to{transform:translateY(380px)}}
        .city-rain{animation:cityRain .9s linear infinite}
      `}</style>
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          {validScenarios.map((s) => (
            <button
              key={s.id}
              onClick={() => setScenarioId(s.id as number)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                s.id === scenario.id ? "bg-blue-600 text-white border-blue-600" : "hover:bg-muted"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          Scénario : {scenario.name} ({scenario.severity}) · ambiance : {sky.label}. Hauteur du bâtiment = ratio CET1 après stress. Couleur = verdict. Clique sur un bâtiment pour le détail.
        </p>

        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg" style={{ minWidth: 620 }}>
            <defs>
              <linearGradient id="citySky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={sky.top} />
                <stop offset="100%" stopColor={sky.bottom} />
              </linearGradient>
            </defs>
            <rect width={W} height={H} fill="url(#citySky)" />
            {scenario.severity === "EXTREME" &&
              [60, 160, 260, 360, 460, 560, 660, 760, 860].map((x, i) => (
                <line key={x} x1={x} y1={0} x2={x - 8} y2={22} stroke="#fca5a5" strokeWidth={2}
                  className="city-rain" style={{ animationDelay: `${i * 0.1}s` }} />
              ))}
            {scenario.severity === "MODERATE" && <circle cx={820} cy={60} r={30} fill="#fbbf24" opacity={0.8} />}
            <rect x={0} y={groundY} width={W} height={H - groundY} fill={dark ? "#1f2937" : "#9ca3af"} />

            {validBanks.map((b, i) => {
              const run = latest.get(`${b.id}-${scenario.id}`);
              const cx = LEFT + slot * i + slot / 2;
              const x = cx - bw / 2;
              if (!run) {
                return (
                  <g key={b.id}>
                    <rect x={x} y={groundY - 60} width={bw} height={60} fill="none" stroke="#9ca3af" strokeDasharray="5 4" />
                    <text x={cx} y={groundY - 25} textAnchor="middle" fontSize={11} fill="#9ca3af">Non simulé</text>
                    <text x={cx} y={groundY + 22} textAnchor="middle" fontSize={12} fill="#fff">{b.name}</text>
                  </g>
                );
              }
              const h = hOf(run.cet1After);
              const y = groundY - h;
              const color = COLORS[run.verdict] ?? "#6b7280";
              const rows = Math.max(1, Math.floor((h - 14) / 26));
              return (
                <g key={b.id} onClick={() => setSelectedBank(b.id as number)} style={{ cursor: "pointer" }}
                  className={run.verdict === "FAIL" ? "city-shake" : ""}>
                  <rect x={x} y={y} width={bw} height={h} fill={color} stroke={selectedBank === b.id ? "#fff" : "#111827"} strokeWidth={selectedBank === b.id ? 4 : 2} rx={4} />
                  {Array.from({ length: rows }).map((_, r) =>
                    [0, 1, 2].map((c) => (
                      <rect key={`${r}-${c}`} x={x + 12 + c * ((bw - 24) / 3)} y={y + 12 + r * 26}
                        width={(bw - 24) / 3 - 6} height={14} fill="#fef9c3" opacity={run.verdict === "FAIL" ? 0.35 : 0.85} />
                    ))
                  )}
                  {run.verdict === "FAIL" && (
                    <polyline points={`${cx},${y} ${cx - 8},${y + h * 0.3} ${cx + 6},${y + h * 0.55} ${cx - 4},${y + h * 0.85}`}
                      fill="none" stroke="#111827" strokeWidth={3} />
                  )}
                  <text x={cx} y={y - 8} textAnchor="middle" fontSize={13} fontWeight={700} fill="#fff" stroke="#111827" strokeWidth={3} paintOrder="stroke">
                    {run.verdict} · {fmt(run.cet1After)} %
                  </text>
                  <text x={cx} y={groundY + 22} textAnchor="middle" fontSize={12} fill="#fff">{b.name}</text>
                </g>
              );
            })}
          {[{ t: 8, label: "Seuil FAIL 8 %", dot: "#ef4444" }, { t: 10, label: "Seuil WARN 10 %", dot: "#f59e0b" }].map((s) => (
              <g key={s.t} pointerEvents="none">
                <line x1={LEFT - 4} x2={W} y1={groundY - hOf(s.t)} y2={groundY - hOf(s.t)} stroke="#d1d5db" strokeWidth={1} strokeDasharray="5 5" opacity={0.9} />
                <rect x={4} y={groundY - hOf(s.t) - 11} width={LEFT - 12} height={22} rx={4} fill="#374151" opacity={0.95} />
                <circle cx={15} cy={groundY - hOf(s.t)} r={4} fill={s.dot} />
                <text x={24} y={groundY - hOf(s.t) + 4} fontSize={10.5} fontWeight={700} fill="#f9fafb">{s.label}</text>
              </g>
            ))}
          </svg>
        </div>

        {selBankObj && (
          <div className="mt-4 rounded-lg border border-border bg-muted/30 p-4 text-sm">
            {selRun ? (
              <>
                <div className="mb-2 font-semibold">{selRun.bankName} · {selRun.scenarioName} · {selRun.verdict}</div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div>CET1 : {fmt(selRun.cet1Before)} % → <b>{fmt(selRun.cet1After)} %</b></div>
                  <div>LCR : {fmt(selRun.lcrBefore)} % → <b>{fmt(selRun.lcrAfter)} %</b></div>
                  <div>NSFR : {fmt(selRun.nsfrBefore)} % → <b>{fmt(selRun.nsfrAfter)} %</b></div>
                  <div>Perte de crédit : {fmt(selRun.additionalCreditLoss)}</div>
                  <div>Perte de taux : {fmt(selRun.rateLoss)}</div>
                  <div>Perte de marge : {fmt(selRun.marginLoss)}</div>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{selRun.explanation}</p>
              </>
            ) : (
              <span>{selBankObj.name} n’a pas encore été simulée sous ce scénario.</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}