import { useCallback, useEffect, useState, type ReactNode } from "react";
import { errorMessage } from "../../../../api/client";
import { DISPLAY } from "../../../../shared/ui";

/**
 * Petits elements communs aux cartes de la section « Recherche IA » de l'administration (lecture seule).
 */

/** Chargement d'une ressource ; reload() la relit. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  // load est une fonction de endpoints.ts, stable : seul tick declenche une nouvelle lecture
  const stableLoad = useCallback(load, []);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    stableLoad()
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => { if (!cancelled) setError(errorMessage(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [stableLoad, tick]);
  return { data, error, loading, reload: () => setTick((n) => n + 1) };
}

/** En-tete de carte : titre et explication. */
export function CardHeader({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-border/60">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-foreground" style={DISPLAY}>{title}</h3>
        {text && <p className="text-[11px] text-muted-foreground mt-0.5 max-w-3xl">{text}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}

const TONES = {
  ok: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  bad: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  warn: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  explo: "bg-violet-50 text-violet-800 dark:bg-violet-950/40 dark:text-violet-200",
  neutral: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
} as const;

/** Pastille de statut. */
export function Pill({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <span className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap ${TONES[tone]}`}>{children}</span>;
}

/** Ligne « libelle : valeur ». */
export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 border-b border-border/40 last:border-0 text-[12px]">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-foreground text-right min-w-0 break-words">{children}</span>
    </div>
  );
}

/** Ecart en points de pourcentage par trade (fraction 0.0042 -> « +0.42 pt »). */
export const ptText = (v: number | null | undefined, digits = 2) =>
  v == null || !Number.isFinite(v) ? "—" : `${v * 100 > 0 ? "+" : ""}${(v * 100).toFixed(digits)} pt`;

/** Intervalle de confiance en points (« [+0.09 ; +0.76] pt »). */
export const ciText = (low: number | null | undefined, high: number | null | undefined) =>
  low == null || high == null ? "—" : `[${ptText(low).replace(" pt", "")} ; ${ptText(high).replace(" pt", "")}] pt`;
