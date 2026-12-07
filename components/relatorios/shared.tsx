"use client";

import { useQuery } from "@tanstack/react-query";

import { DaySummary, PeriodReport, ProductSales } from "@/lib/api/types/reports";
import { addDays, formatMoney } from "@/lib/money";
import { ReportsService } from "@/lib/services/ReportsService";
import { cn } from "@/lib/utils";

export const reportKeys = {
  period: (from: string, to: string) => ["reports", "period", from, to] as const,
};

export function usePeriodReport(from: string, to: string, enabled = true) {
  return useQuery({ queryKey: reportKeys.period(from, to), queryFn: () => ReportsService.period(from, to), enabled, staleTime: 30_000 });
}

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const WEEKDAYS_PLURAL = ["Domingos", "Segundas", "Terças", "Quartas", "Quintas", "Sextas", "Sábados"];
const SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function parse(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function daysBetween(from: string, to: string) {
  return Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000) + 1;
}

/** "05/12" ou "05/12/2026". */
export function formatDay(iso: string, withYear = false) {
  const [y, m, d] = iso.split("-");
  return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

/** Todos os dias do período, com zero onde não houve venda (a API só devolve dias com movimento). */
export function fillDays(from: string, to: string, days: DaySummary[]): DaySummary[] {
  const byDate = new Map(days.map((d) => [d.businessDate, d]));
  const total = daysBetween(from, to);
  return Array.from({ length: Math.max(0, total) }, (_, i) => {
    const date = addDays(from, i);
    return byDate.get(date) ?? { businessDate: date, closedTabs: 0, totalCents: 0, averageTicketCents: 0, salesCostCents: 0 };
  });
}

/** Variação em relação ao período anterior: "+12% que a semana passada". Sem base, null. */
export function change(current: number, previous: number | null | undefined) {
  if (previous == null || previous === 0) return null;
  return (current - previous) / previous;
}

export function formatChange(value: number | null, versus: string) {
  if (value == null) return `Sem movimento ${versus} para comparar`;
  const pct = Math.round(value * 100);
  if (pct === 0) return `Igual ${versus}`;
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct)}% ${versus}`;
}

export function changeTone(value: number | null): "good" | "danger" | "default" {
  if (value == null || Math.round(value * 100) === 0) return "default";
  return value > 0 ? "good" : "danger";
}

/** FN-22: resumo em texto do gráfico ("Sextas e sábados são os dias mais fortes"). */
export function strongestDaysText(days: DaySummary[]) {
  const withSales = days.filter((d) => d.totalCents > 0);
  if (withSales.length === 0) return "Nenhuma venda no período.";
  if (days.length < 14) {
    const best = withSales.reduce((a, b) => (b.totalCents > a.totalCents ? b : a));
    const weekday = WEEKDAYS[parse(best.businessDate).getDay()];
    return `O dia mais forte foi ${weekday}, ${formatDay(best.businessDate)}, com ${formatMoney(best.totalCents)}.`;
  }
  // Média por dia da semana (só conta os dias que aparecem no período).
  const sum = Array(7).fill(0);
  const count = Array(7).fill(0);
  days.forEach((d) => {
    const w = parse(d.businessDate).getDay();
    sum[w] += d.totalCents;
    count[w] += 1;
  });
  const avg = sum.map((s, i) => (count[i] ? s / count[i] : 0));
  const ranked = avg.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v);
  const [first, second] = ranked;
  if (second && second.v >= first.v * 0.8 && second.v > 0) {
    const pair = [first.i, second.i].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    return `${WEEKDAYS_PLURAL[pair[0]]} e ${WEEKDAYS_PLURAL[pair[1]].toLowerCase()} são os dias mais fortes (média de ${formatMoney(Math.round((first.v + second.v) / 2))}).`;
  }
  return `${WEEKDAYS_PLURAL[first.i]} são os dias mais fortes (média de ${formatMoney(Math.round(first.v))}).`;
}

type Bar = { key: string; label: string; title: string; totalCents: number; highlight: boolean };

/** Períodos longos (mais de 62 dias) viram barras por mês. */
function toBars(days: DaySummary[], today: string): Bar[] {
  if (days.length <= 62) {
    return days.map((d) => ({
      key: d.businessDate,
      label: days.length <= 7 ? SHORT[parse(d.businessDate).getDay()] : formatDay(d.businessDate).slice(0, 2),
      title: `${WEEKDAYS[parse(d.businessDate).getDay()]}, ${formatDay(d.businessDate)}`,
      totalCents: d.totalCents,
      highlight: d.businessDate === today,
    }));
  }
  const months = new Map<string, Bar>();
  days.forEach((d) => {
    const key = d.businessDate.slice(0, 7);
    const bar = months.get(key) ?? { key, label: MONTHS[Number(key.slice(5)) - 1], title: `${MONTHS[Number(key.slice(5)) - 1]}/${key.slice(0, 4)}`, totalCents: 0, highlight: today.startsWith(key) };
    bar.totalCents += d.totalCents;
    months.set(key, bar);
  });
  return Array.from(months.values());
}

/**
 * Gráfico de faturamento (FN-03, FN-22) com o dia de hoje em destaque.
 * FN-09: a figura tem um resumo em texto e uma tabela só para leitor de tela com os mesmos valores.
 */
export function RevenueChart({ days, today, summary, className }: { days: DaySummary[]; today: string; summary: string; className?: string }) {
  const bars = toBars(days, today);
  const max = Math.max(1, ...bars.map((b) => b.totalCents));
  const dense = bars.length > 16;

  return (
    <figure className={cn("flex flex-col gap-3", className)}>
      <div className="flex h-48 items-end gap-1.5" aria-hidden="true">
        {bars.map((b) => (
          <div key={b.key} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${b.title}: ${formatMoney(b.totalCents)}`}>
            {!dense && b.totalCents > 0 && (
              <span className={cn("text-[11px] font-semibold tabular-nums", b.highlight ? "text-black-800" : "text-gray-700")}>
                {formatMoney(b.totalCents).replace(/,\d\d$/, "")}
              </span>
            )}
            <div
              className={cn("w-full rounded-t-md", b.highlight ? "bg-signal-500" : "bg-black-800/80 group-hover:bg-black-800", b.totalCents === 0 && "bg-gray-400")}
              style={{ height: `${Math.max(b.totalCents > 0 ? 3 : 1, (b.totalCents / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 border-t border-gray-400 pt-1.5" aria-hidden="true">
        {bars.map((b, i) => (
          <span key={b.key} className={cn("min-w-0 flex-1 text-center text-[11px]", b.highlight ? "font-bold text-black-800" : "text-gray-700")}>
            {dense && i % 2 === 1 && bars.length > 31 ? "" : b.label}
          </span>
        ))}
      </div>
      <figcaption className="text-sm text-gray-700">{summary}</figcaption>
      <table className="sr-only">
        <caption>Faturamento por {bars.length === days.length ? "dia" : "mês"}</caption>
        <thead><tr><th>Período</th><th>Faturamento</th></tr></thead>
        <tbody>
          {bars.map((b) => <tr key={b.key}><td>{b.title}{b.highlight ? " (hoje)" : ""}</td><td>{formatMoney(b.totalCents)}</td></tr>)}
        </tbody>
      </table>
    </figure>
  );
}

/** Quantidade vendida: inteiro para unidades, kg com 3 casas para o prato no quilo. */
export function formatSoldQty(quantity: number) {
  return Number.isInteger(quantity)
    ? new Intl.NumberFormat("pt-BR").format(quantity)
    : `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(quantity)} kg`;
}

/** Mais vendidos com barra proporcional (FN-04, FN-23). */
export function TopProductsList({ products, limit = 8, showTotal = false }: { products: ProductSales[]; limit?: number; showTotal?: boolean }) {
  const list = products.slice(0, limit);
  const max = Math.max(1, ...list.map((p) => p.totalCents));
  if (list.length === 0) return <p className="text-sm text-gray-700">Nenhuma venda no período.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {list.map((p, i) => (
        <li key={p.productName} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold"><span className="text-gray-700">{i + 1}.</span> {p.productName}</span>
            <span className="shrink-0 tabular-nums text-gray-700">
              {formatSoldQty(p.quantity)}{showTotal && <> · <span className="font-semibold text-black-800">{formatMoney(p.totalCents)}</span></>}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-gray-300" aria-hidden="true">
            <div className="h-full rounded-full bg-signal-500" style={{ width: `${(p.totalCents / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Faturamento do período (comandas fechadas, já com taxa de serviço e descontos). */
export function revenueOf(report: PeriodReport | undefined) {
  return report?.sales.totalCents ?? 0;
}
