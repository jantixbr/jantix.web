"use client";

import { useQuery } from "@tanstack/react-query";

import { Card } from "@/components/gestao/app-shell";
import { StockService } from "@/lib/services/StockService";
import { cn } from "@/lib/utils";

export const stockKeys = {
  items: ["stock", "items"] as const,
  summary: ["stock", "summary"] as const,
  movements: ["stock", "movements"] as const,
  suggestion: (id: string) => ["stock", "production", id] as const,
  list: ["purchasing", "list"] as const,
  suppliers: ["purchasing", "suppliers"] as const,
};

export function useStockItems() {
  return useQuery({ queryKey: stockKeys.items, queryFn: () => StockService.items() });
}

/** Indicador do topo das telas (ES-10, FN-02). */
export function Kpi({ label, value, hint, tone = "default" }: { label: string; value: string; hint?: string; tone?: "default" | "danger" | "good" }) {
  return (
    <Card className="flex flex-col gap-1 p-5">
      <p className="text-sm font-semibold text-gray-700">{label}</p>
      <p className={cn("font-display text-3xl", tone === "danger" && "text-support-red", tone === "good" && "text-support-green")}>{value}</p>
      {hint && <p className="text-sm text-gray-700">{hint}</p>}
    </Card>
  );
}

/** Barra de nível do item: atual em relação ao ideal (sem ideal, ao dobro do mínimo). */
export function LevelBar({ current, min, par }: { current: number; min: number; par: number }) {
  const target = par > 0 ? par : min > 0 ? min * 2 : 0;
  const ratio = target > 0 ? Math.max(0, Math.min(1, current / target)) : current > 0 ? 1 : 0;
  const low = (min > 0 || par > 0) && current <= min;
  return (
    <div className="h-2 w-28 overflow-hidden rounded-full bg-gray-400" role="presentation">
      <div className={cn("h-full rounded-full", low ? "bg-support-red" : ratio < 0.5 ? "bg-support-yellow" : "bg-support-green")} style={{ width: `${ratio * 100}%` }} />
    </div>
  );
}

/** Situação com texto, nunca só pela cor (RG-20). */
export function StockStatus({ low }: { low: boolean }) {
  return low ? (
    <span className="inline-flex rounded-full bg-support-red/10 px-2.5 py-1 text-xs font-bold text-support-red">Comprar</span>
  ) : (
    <span className="inline-flex rounded-full bg-support-green/10 px-2.5 py-1 text-xs font-bold text-support-green">OK</span>
  );
}

/** Campo numérico curto, com unidade à direita. */
export function QtyField({ id, label, value, onChange, unit, hint, className, autoFocus }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  unit?: string;
  hint?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <div className="flex h-12 items-center gap-2 rounded-xl border border-gray-450 bg-white px-4 focus-within:border-black-800 focus-within:ring-2 focus-within:ring-signal-500/30">
        <input
          id={id}
          inputMode="decimal"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d,.-]/g, ""))}
          className="w-full bg-transparent text-right text-base font-semibold focus:outline-none"
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        {unit && <span className="text-gray-700">{unit}</span>}
      </div>
      {hint && <p id={`${id}-hint`} className="text-sm text-gray-700">{hint}</p>}
    </div>
  );
}
