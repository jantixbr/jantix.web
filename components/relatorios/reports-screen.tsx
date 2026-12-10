"use client";

import { useMemo, useState } from "react";

import { Kpi } from "@/components/estoque/shared";
import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { DownloadIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { PAYMENT_LABELS, PaymentMethod } from "@/lib/api/types/cash";
import { PeriodReport } from "@/lib/api/types/reports";
import { addDays, businessToday, formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

import { change, changeTone, daysBetween, fillDays, formatChange, formatDay, formatSoldQty, RevenueChart, strongestDaysText, usePeriodReport } from "./shared";

type Period = "week" | "month" | "year" | "custom";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "Semana" },
  { key: "month", label: "Mês" },
  { key: "year", label: "Ano" },
  { key: "custom", label: "Escolher" },
];

type Range = { from: string; to: string };

/** Mesmo intervalo, um mês ou um ano antes (dia ajustado ao fim do mês: 31/03 → 28/02). */
function shift(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const day = Math.min(d, last);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** FN-20: período atual e o anterior, do mesmo tamanho, para a comparação de FN-21. */
export function ranges(period: Period, today: string, custom: Range): { current: Range; previous: Range; versus: string } {
  if (period === "week") {
    const current = { from: addDays(today, -6), to: today };
    return { current, previous: { from: addDays(today, -13), to: addDays(today, -7) }, versus: "que os 7 dias anteriores" };
  }
  if (period === "month") {
    const current = { from: `${today.slice(0, 8)}01`, to: today };
    return { current, previous: { from: shift(current.from, -1), to: shift(today, -1) }, versus: "que o mesmo período do mês passado" };
  }
  if (period === "year") {
    const current = { from: `${today.slice(0, 4)}-01-01`, to: today };
    return { current, previous: { from: shift(current.from, -12), to: shift(today, -12) }, versus: "que o mesmo período do ano passado" };
  }
  const length = daysBetween(custom.from, custom.to);
  return { current: custom, previous: { from: addDays(custom.from, -length), to: addDays(custom.from, -1) }, versus: "que o período anterior" };
}

/**
 * Relatórios (FN-20 a FN-25): faturamento, despesas, quanto sobrou e comandas do período, comparados ao período anterior;
 * gráfico por dia com resumo em texto; mais vendidos; para onde foi o dinheiro; e a planilha do período em CSV.
 */
export function ReportsScreen() {
  const today = businessToday();
  const [period, setPeriod] = useState<Period>("month");
  const [custom, setCustom] = useState<Range>({ from: addDays(today, -29), to: today });
  const customValid = custom.from <= custom.to && daysBetween(custom.from, custom.to) <= 366;
  const { current, previous, versus } = ranges(period, today, custom);
  const enabled = period !== "custom" || customValid;

  const report = usePeriodReport(current.from, current.to, enabled);
  const before = usePeriodReport(previous.from, previous.to, enabled);
  const data = report.data;
  const prev = before.data;

  const days = useMemo(() => (data ? fillDays(data.from, data.to, data.days) : []), [data]);

  const revenue = data?.sales.totalCents ?? 0;
  const revenueChange = change(revenue, prev?.sales.totalCents);
  const expenseShare = revenue > 0 && data ? data.expensesCents / revenue : null;

  return (
    <>
      <PageHeader
        title="Relatórios"
        description={`De ${formatDay(current.from, true)} a ${formatDay(current.to, true)}, em dias de operação (a madrugada conta no dia em que o caixa abriu).`}
        actions={
          <div className="flex items-center gap-3">
            <div role="radiogroup" aria-label="Período" className="flex max-w-full overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-inset ring-gray-450">
              {PERIODS.map((p) => (
                <button key={p.key} type="button" role="radio" aria-checked={period === p.key} onClick={() => setPeriod(p.key)}
                  className={cn("h-10 rounded-lg px-4 text-sm font-semibold", period === p.key ? "bg-black-800 text-white" : "hover:bg-gray-200")}>
                  {p.label}
                </button>
              ))}
            </div>
            <Button size="lg" variant="secondary" disabled={!data} onClick={() => data && downloadCsv(data, days)}>
              <DownloadIcon className="size-5" /> Baixar planilha
            </Button>
          </div>
        }
      />

      {period === "custom" && (
        <Card className="mb-6 flex flex-wrap items-end gap-4">
          <DateField label="De" value={custom.from} max={today} onChange={(from) => setCustom((c) => ({ ...c, from }))} />
          <DateField label="Até" value={custom.to} max={today} onChange={(to) => setCustom((c) => ({ ...c, to }))} />
          {!customValid && <p className="pb-3 text-sm text-support-red">Escolha um período de até 1 ano, com o início antes do fim.</p>}
        </Card>
      )}

      {report.error && <Notice tone="error" className="mb-6">{parseApiError(report.error).firstMessage()}</Notice>}

      {/* FN-21 */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Faturamento" value={data ? formatMoney(revenue) : "…"} tone={changeTone(revenueChange)}
          hint={data && prev ? formatChange(revenueChange, versus) : undefined} />
        <Kpi label="Despesas" value={data ? formatMoney(data.expensesCents) : "…"}
          hint={data ? (expenseShare != null ? `${Math.round(expenseShare * 100)}% do faturamento` : "Sem faturamento no período") : undefined} />
        <Kpi label="Quanto sobrou" value={data ? formatMoney(data.resultCents) : "…"} tone={data && data.resultCents < 0 ? "danger" : "default"}
          hint={data ? `Custo das vendas pelo estoque: ${formatMoney(data.salesCostCents)}` : undefined} />
        <Kpi label="Comandas" value={data ? String(data.sales.closedTabs) : "…"}
          hint={data ? `Ticket médio ${formatMoney(data.sales.averageTicketCents)}` : undefined} />
      </div>

      {/* FN-22 */}
      <Card className="mb-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-display text-xl">Faturamento {days.length > 62 ? "por mês" : "por dia"}</h2>
          {data && <p className="text-sm text-gray-700">Total <span className="font-semibold text-black-800">{formatMoney(revenue)}</span></p>}
        </div>
        {report.isLoading ? <p className="py-16 text-center text-gray-700">Carregando…</p> : (
          <RevenueChart days={days} today={today} summary={strongestDaysText(days)} />
        )}
      </Card>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* FN-23 */}
        <Card className="p-0">
          <h2 className="p-5 pb-3 font-display text-xl">Mais vendidos</h2>
          <TopTable data={data} />
        </Card>

        {/* FN-24 */}
        <Card className="p-0">
          <h2 className="p-5 pb-1 font-display text-xl">Para onde foi o dinheiro</h2>
          <p className="px-5 pb-3 text-sm text-gray-700">Despesas do período por tipo.</p>
          <ExpensesList data={data} />
        </Card>
      </div>
    </>
  );
}

function DateField({ label, value, max, onChange }: { label: string; value: string; max: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {label}
      <input type="date" value={value} max={max} onChange={(e) => e.target.value && onChange(e.target.value)}
        className="h-12 rounded-xl border border-gray-450 bg-white px-3 text-base font-normal focus:border-black-800 focus:outline-none" />
    </label>
  );
}

function TopTable({ data }: { data: PeriodReport | undefined }) {
  const items = data?.topProducts ?? [];
  const max = Math.max(1, ...items.map((p) => p.totalCents));
  return (
    <div className="overflow-x-auto"><table className="w-full text-sm min-w-[36rem]">
      <thead>
        <tr className="border-y border-gray-400 text-left text-xs uppercase tracking-wide text-gray-700">
          <th className="px-5 py-3 font-semibold">Item</th>
          <th className="py-3 font-semibold"><span className="sr-only">Proporção</span></th>
          <th className="py-3 text-right font-semibold">Vendidos</th>
          <th className="px-5 py-3 text-right font-semibold">Faturou</th>
        </tr>
      </thead>
      <tbody>
        {!data && <tr><td colSpan={4} className="px-5 py-8 text-center text-gray-700">Carregando…</td></tr>}
        {data && items.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-gray-700">Nenhuma venda no período.</td></tr>}
        {items.map((p) => (
          <tr key={p.productName} className="border-b border-gray-400 last:border-0">
            <td className="px-5 py-3 font-semibold">{p.productName}</td>
            <td className="w-[30%] py-3 pr-4">
              <div className="h-2 overflow-hidden rounded-full bg-gray-300" aria-hidden="true">
                <div className="h-full rounded-full bg-signal-500" style={{ width: `${(p.totalCents / max) * 100}%` }} />
              </div>
            </td>
            <td className="whitespace-nowrap py-3 text-right tabular-nums">{formatSoldQty(p.quantity)}</td>
            <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums">{formatMoney(p.totalCents)}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

function ExpensesList({ data }: { data: PeriodReport | undefined }) {
  const total = data?.expensesCents ?? 0;
  const items = [...(data?.expenses ?? [])].sort((a, b) => b.amountCents - a.amountCents);
  if (!data) return <p className="border-t border-gray-400 px-5 py-6 text-gray-700">Carregando…</p>;
  if (items.length === 0) return <p className="border-t border-gray-400 px-5 py-6 text-sm text-gray-700">Nenhuma despesa lançada no período.</p>;
  return (
    <ul>
      {items.map((e) => {
        const share = total > 0 ? e.amountCents / total : 0;
        return (
          <li key={e.categoryName} className="flex flex-col gap-1.5 border-t border-gray-400 px-5 py-3">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold">{e.categoryName}</span>
              <span className="tabular-nums"><span className="font-semibold">{formatMoney(e.amountCents)}</span> <span className="text-gray-700">· {Math.round(share * 100)}%</span></span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-300" aria-hidden="true">
              <div className="h-full rounded-full bg-support-red/80" style={{ width: `${share * 100}%` }} />
            </div>
            {e.paidCents < e.amountCents && <p className="text-xs text-gray-700">{formatMoney(e.amountCents - e.paidCents)} ainda a pagar</p>}
          </li>
        );
      })}
      <li className="flex justify-between border-t border-gray-400 px-5 py-3 text-sm font-bold">
        <span>Total</span>
        <span className="tabular-nums">{formatMoney(total)}</span>
      </li>
    </ul>
  );
}

/** "1234,56" para planilha em português (sem "R$", vírgula decimal). */
function csvMoney(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function csvCell(value: string | number) {
  const text = String(value);
  return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * FN-25: planilha do período gerada no navegador. Separador ";" e BOM UTF-8 para o Excel em português abrir certo.
 * Seções: resumo, faturamento por dia, mais vendidos, despesas por tipo e formas de pagamento.
 */
export function downloadCsv(data: PeriodReport, days: ReturnType<typeof fillDays>) {
  const rows: (string | number)[][] = [
    ["Relatório Jantix", `${formatDay(data.from, true)} a ${formatDay(data.to, true)}`],
    [],
    ["Resumo", "Valor (R$)"],
    ["Faturamento", csvMoney(data.sales.totalCents)],
    ["Descontos", csvMoney(data.sales.discountCents)],
    ["Taxa de serviço", csvMoney(data.sales.serviceFeeCents)],
    ["Comandas fechadas", data.sales.closedTabs],
    ["Ticket médio", csvMoney(data.sales.averageTicketCents)],
    ["Custo das vendas (estoque)", csvMoney(data.salesCostCents)],
    ["Perdas (estoque)", csvMoney(data.lossCostCents)],
    ["Despesas", csvMoney(data.expensesCents)],
    ["Outras receitas", csvMoney(data.otherIncomeCents)],
    ["Quanto sobrou", csvMoney(data.resultCents)],
    [],
    ["Dia", "Comandas", "Faturamento (R$)", "Ticket médio (R$)", "Custo das vendas (R$)"],
    ...days.map((d) => [formatDay(d.businessDate, true), d.closedTabs, csvMoney(d.totalCents), csvMoney(d.averageTicketCents), csvMoney(d.salesCostCents)]),
    [],
    ["Item", "Quantidade", "Faturou (R$)"],
    ...data.topProducts.map((p) => [p.productName, String(p.quantity).replace(".", ","), csvMoney(p.totalCents)]),
    [],
    ["Despesa", "Valor (R$)", "Pago (R$)"],
    ...data.expenses.map((e) => [e.categoryName, csvMoney(e.amountCents), csvMoney(e.paidCents)]),
    [],
    ["Forma de pagamento", "Valor (R$)"],
    ...data.payments.map((p) => [PAYMENT_LABELS[p.label as PaymentMethod] ?? p.label, csvMoney(p.amountCents)]),
  ];

  const csv = "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `jantix-relatorio-${data.from}-a-${data.to}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
