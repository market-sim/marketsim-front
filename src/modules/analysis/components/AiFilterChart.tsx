import { CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AiCurveRow } from "../aiFilter";
import { CHART_MARGIN, useChartColors, useTimeAxis, Y_AXIS_WIDTH, yTick } from "../chartTheme";
import { money, moneyCompact } from "../format";
import ChartTooltip, { type TooltipSeries } from "./ChartTooltip";

/**
 * Capital du meme backtest avec et sans le filtre IA, et buy & hold, sur les memes seances.
 * Couleurs : bleu (avec filtre, la courbe du resultat), ambre en tirets (sans filtre), gris (buy & hold) :
 * le tiret distingue les deux strategies meme sans voir les couleurs.
 */
export default function AiFilterChart({ rows, splitAt }: { rows: AiCurveRow[]; splitAt?: string }) {
  const c = useChartColors();
  const xAxis = useTimeAxis(rows, c);
  const hasUnfiltered = rows.some((r) => r.unfiltered != null);
  const series: TooltipSeries[] = [
    { key: "filtered", label: "Avec filtre IA", color: c.blue, format: money },
    ...(hasUnfiltered ? [{ key: "unfiltered", label: "Sans filtre", color: c.amber, format: money }] : []),
    { key: "buyHold", label: "Buy & hold", color: c.neutral, format: money },
  ];
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={rows} margin={CHART_MARGIN}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis {...xAxis} />
        <YAxis width={Y_AXIS_WIDTH} domain={["auto", "auto"]} tick={yTick(c)} tickLine={false} axisLine={false} tickFormatter={moneyCompact} />
        <Tooltip isAnimationActive={false} cursor={{ stroke: c.axis, strokeWidth: 1 }}
          content={(p) => <ChartTooltip active={p.active} label={p.label} payload={p.payload} series={series} />} />
        {splitAt && (
          <ReferenceLine x={splitAt} stroke={c.axis} strokeDasharray="4 4"
            label={{ value: "Début du test", position: "insideTopLeft", fontSize: 10, fill: c.axis }} />
        )}
        <Line dataKey="buyHold" stroke={c.neutral} strokeWidth={1.4} dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
        {hasUnfiltered && (
          <Line dataKey="unfiltered" stroke={c.amber} strokeWidth={1.8} strokeDasharray="6 4" dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
        )}
        <Line dataKey="filtered" stroke={c.blue} strokeWidth={2} dot={false} activeDot={{ r: 3.5 }} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
