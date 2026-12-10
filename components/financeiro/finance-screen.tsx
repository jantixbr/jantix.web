"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Kpi } from "@/components/estoque/shared";
import { Card, PageHeader } from "@/components/gestao/app-shell";
import { change, changeTone, fillDays, formatChange, RevenueChart, strongestDaysText, TopProductsList, usePeriodReport } from "@/components/relatorios/shared";
import { useSession } from "@/components/session/session-provider";
import { PlusIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { PAYMENT_LABELS, PaymentMethod } from "@/lib/api/types/cash";
import { Permissions } from "@/lib/api/types/session";
import { CashflowItem, FINANCE_PAYMENT_LABELS, FinancePaymentMethod } from "@/lib/api/types/finance";
import { addDays, businessToday, formatMoney, formatWhen } from "@/lib/money";
import { FinanceService } from "@/lib/services/FinanceService";
import { greeting, useNow } from "@/lib/time";
import { cn } from "@/lib/utils";

type Period = "today" | "week" | "month";

const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Hoje" },
  { key: "week", label: "7 dias" },
  { key: "month", label: "Mês" },
];

export const financeKeys = {
  cashflow: (from: string, to: string) => ["finance", "cashflow", from, to] as const,
  categories: ["finance", "categories"] as const,
  entries: ["finance", "entries"] as const,
};

/** Período em dias operacionais (RG-29). */
export function periodRange(period: Period, today = businessToday()) {
  if (period === "today") return { from: today, to: today };
  if (period === "week") return { from: addDays(today, -6), to: today };
  return { from: `${today.slice(0, 8)}01`, to: today };
}

/** FN-02: com o que comparar. Hoje → mesmo dia da semana anterior; 7 dias → os 7 anteriores; mês → mesmo trecho do mês passado. */
function previousRange(period: Period, today: string) {
  if (period === "today") {
    const day = addDays(today, -7);
    return { from: day, to: day, versus: "que a semana passada" };
  }
  if (period === "week") return { from: addDays(today, -13), to: addDays(today, -7), versus: "que os 7 dias anteriores" };
  const [y, m, d] = today.split("-").map(Number);
  const first = new Date(y, m - 2, 1);
  const last = Math.min(d, new Date(y, m - 1, 0).getDate());
  const prefix = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}`;
  return { from: `${prefix}-01`, to: `${prefix}-${String(last).padStart(2, "0")}`, versus: "que o mês passado" };
}

/**
 * Financeiro (FN-01 a FN-08): saudação e período; indicadores do período comparados (faturamento, comandas, ticket, despesas);
 * faturamento da semana com hoje em destaque; mais vendidos; entradas (comandas pagas no caixa) e saídas (despesas e compras)
 * juntas; e o resultado do período: entrou, saiu e o que sobrou.
 */
export function FinanceScreen() {
  const { session, can } = useSession();
  const now = useNow(60_000);
  const [period, setPeriod] = useState<Period>("month");
  const today = businessToday();
  const { from, to } = periodRange(period, today);
  const cashflow = useQuery({ queryKey: financeKeys.cashflow(from, to), queryFn: () => FinanceService.cashflow(from, to, 200) });
  const data = cashflow.data;

  // Indicadores e gráficos vêm dos relatórios (só para quem pode ver relatórios).
  const canReports = can(Permissions.ReportsView);
  const previous = previousRange(period, today);
  const report = usePeriodReport(from, to, canReports);
  const before = usePeriodReport(previous.from, previous.to, canReports);
  const week = usePeriodReport(addDays(today, -6), today, canReports);
  const weekDays = week.data ? fillDays(week.data.from, week.data.to, week.data.days) : [];
  const sales = report.data?.sales;
  const revenueChange = sales ? change(sales.totalCents, before.data?.sales.totalCents) : null;

  return (
    <>
      <PageHeader
        title="Financeiro"
        description={`${greeting(now)}${session?.firstName ? `, ${session.firstName}` : ""}! Entradas do caixa e saídas da casa, no mesmo lugar.`}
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
            <Link href="/financeiro/despesa" className="inline-flex h-12 items-center gap-2 rounded-xl bg-black-800 px-5 font-semibold text-white hover:bg-black-700">
              <PlusIcon className="size-5" /> Lançar despesa
            </Link>
          </div>
        }
      />

      {cashflow.error && <Notice tone="error" className="mb-6">{parseApiError(cashflow.error).firstMessage()}</Notice>}
      {report.error && <Notice tone="error" className="mb-6">{parseApiError(report.error).firstMessage()}</Notice>}

      {canReports && (
        <>
          {/* FN-02 */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Faturamento" value={sales ? formatMoney(sales.totalCents) : "…"} tone={changeTone(revenueChange)}
              hint={sales && before.data ? formatChange(revenueChange, previous.versus) : undefined} />
            <Kpi label="Comandas fechadas" value={sales ? String(sales.closedTabs) : "…"}
              hint={sales ? (sales.openTabs > 0 ? `${sales.openTabs} ${sales.openTabs === 1 ? "aberta" : "abertas"} agora` : "Nenhuma aberta agora") : undefined} />
            <Kpi label="Ticket médio" value={sales ? formatMoney(sales.averageTicketCents) : "…"} hint="Por comanda fechada" />
            <Kpi label="Despesas" value={data ? formatMoney(data.expenseCents) : "…"} tone={data?.expenseCents ? "danger" : "default"}
              hint={data?.pendingExpenseCents ? `${formatMoney(data.pendingExpenseCents)} ainda a pagar` : "Despesas e compras"} />
          </div>

          <div className="mb-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            {/* FN-03 */}
            <Card>
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <h2 className="font-display text-xl">Faturamento da semana</h2>
                {week.data && <p className="text-sm text-gray-700">Total <span className="font-semibold text-black-800">{formatMoney(week.data.sales.totalCents)}</span></p>}
              </div>
              {week.isLoading ? <p className="py-16 text-center text-gray-700">Carregando…</p> : (
                <RevenueChart days={weekDays} today={today} summary={`Hoje em destaque. ${strongestDaysText(weekDays)}`} />
              )}
            </Card>
            {/* FN-04 */}
            <Card>
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <h2 className="font-display text-xl">Mais vendidos</h2>
                <Link href="/relatorios" className="text-sm font-semibold underline">Relatórios</Link>
              </div>
              {report.data ? <TopProductsList products={report.data.topProducts} limit={6} /> : <p className="text-gray-700">Carregando…</p>}
            </Card>
          </div>
        </>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card className="p-0">
        <h2 className="p-5 pb-3 font-display text-xl">Entradas e saídas</h2>
        <ul>
          {cashflow.isLoading && <li className="border-t border-gray-400 px-5 py-6 text-gray-700">Carregando…</li>}
          {data?.items.length === 0 && <li className="border-t border-gray-400 px-5 py-6 text-gray-700">Nada no período.</li>}
          {data?.items.map((item) => <FlowRow key={`${item.source}-${item.id}`} item={item} />)}
        </ul>
        {data && data.items.length >= 200 && <p className="border-t border-gray-400 px-5 py-3 text-sm text-gray-700">Mostrando os 200 mais recentes. Os totais contam o período inteiro.</p>}
      </Card>

      {/* FN-06 */}
      <Card className="flex flex-col gap-4">
        <h2 className="font-display text-xl">Resultado {period === "today" ? "de hoje" : period === "week" ? "dos 7 dias" : "do mês"}</h2>
        <dl className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <dt className="text-gray-700">Entradas</dt>
            <dd className="font-semibold tabular-nums text-support-green">{data ? `+ ${formatMoney(data.incomeCents)}` : "…"}</dd>
          </div>
          {data && data.salesCents !== data.incomeCents && (
            <p className="-mt-2 text-xs text-gray-700">{formatMoney(data.salesCents)} das comandas</p>
          )}
          <div className="flex items-baseline justify-between">
            <dt className="text-gray-700">Saídas</dt>
            <dd className="font-semibold tabular-nums text-support-red">{data ? `− ${formatMoney(data.expenseCents)}` : "…"}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-gray-400 pt-3">
            <dt className="font-bold">Sobrou no caixa</dt>
            <dd className={cn("font-display text-3xl tabular-nums", data && data.balanceCents < 0 && "text-support-red")}>{data ? formatMoney(data.balanceCents) : "…"}</dd>
          </div>
        </dl>
        <p className="text-sm text-gray-700">Entradas menos saídas do período.</p>
      </Card>
      </div>
    </>
  );
}

function methodLabel(method: string | null) {
  if (!method) return null;
  return method
    .split(",")
    .map((m) => FINANCE_PAYMENT_LABELS[m as FinancePaymentMethod] ?? PAYMENT_LABELS[m as PaymentMethod] ?? m)
    .join(" + ");
}

/** Receita em verde, despesa em vermelho, sempre com sinal e texto (RG-20). */
function FlowRow({ item }: { item: CashflowItem }) {
  const income = item.kind === "income";
  const method = methodLabel(item.method);
  return (
    <li className="flex items-center justify-between gap-4 border-t border-gray-400 px-5 py-3">
      <div className="min-w-0">
        <p className="truncate font-semibold">{item.description}</p>
        <p className="text-sm text-gray-700">
          {formatWhen(item.at)}
          {item.categoryName && ` · ${item.categoryName}`}
          {method && ` · ${method}`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {item.status === "pending" && <span className="rounded-full bg-support-ambar-bg px-2.5 py-1 text-xs font-bold text-support-ambar">A pagar</span>}
        <span className={cn("font-semibold tabular-nums", income ? "text-support-green" : "text-support-red")}>
          {income ? "+" : "−"} {formatMoney(item.amountCents)}
        </span>
      </div>
    </li>
  );
}
