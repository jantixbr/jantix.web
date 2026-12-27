"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { CheckIcon, PlusIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { Goal, GoalIndicator, GoalIndicatorKey, GoalPerson, GoalUnit } from "@/lib/api/types/workforce";
import { formatMoney } from "@/lib/money";
import { GoalService } from "@/lib/services/GoalService";
import { cn } from "@/lib/utils";

import { initials } from "./staff-screen";
import { dayMonth, TeamTabs, weekLabel } from "./shared";

export const goalKeys = { list: ["goals"] as const };

/** Cargos com indicador no MVP (Limpeza fica para depois, MT-08). */
export const GOAL_ROLES = [
  { role: "waiter", label: "Garçom" },
  { role: "grill", label: "Churrasqueiro" },
  { role: "cook", label: "Cozinheiro" },
  { role: "cashier", label: "Caixa" },
] as const;

const ROLE_LABEL: Record<string, string> = Object.fromEntries(GOAL_ROLES.map((r) => [r.role, r.label]));

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Valor no formato do indicador: "R$ 2.640", "94%", "1,3", "5". */
export function formatGoalValue(value: number | null, unit: GoalUnit) {
  if (value === null) return "—";
  if (unit === "money" || unit === "money_per_day") return reais.format(value);
  if (unit === "percent") return `${decimal.format(value)}%`;
  return decimal.format(value);
}

/** "Meta: R$ 600 por dia", "Meta: 90% no tempo", "Meta: 1,5 por comanda", "Meta: até 2". */
export function goalTargetLabel(goal: Pick<Goal, "unit" | "target" | "lowerIsBetter" | "indicator" | "period">) {
  const periodWord = goal.period === "day" ? "no dia" : goal.period === "month" ? "no mês" : "na semana";
  switch (goal.unit) {
    case "money_per_day": return `Meta: ${reais.format(goal.target)} por dia`;
    case "money": return `Meta: ${reais.format(goal.target)} ${periodWord}`;
    case "percent": return goal.indicator === "cashier_no_difference" && goal.target >= 100 ? "Meta: todos os turnos" : `Meta: ${decimal.format(goal.target)}% no tempo`;
    case "per_tab": return `Meta: ${decimal.format(goal.target)} por comanda`;
    default: return goal.lowerIsBetter ? `Meta: até ${decimal.format(goal.target)} ${periodWord}` : `Meta: ${decimal.format(goal.target)} ${periodWord}`;
  }
}

/** "R$ 2.640 de R$ 3.000", "94% no tempo", "1,3 por comanda", "5 de 6 turnos". */
function personValue(goal: Goal, p: GoalPerson) {
  switch (goal.indicator) {
    case "waiter_sales": return `${formatGoalValue(p.actual, goal.unit)} de ${reais.format(p.target)}`;
    case "waiter_upsell": return `${formatGoalValue(p.actual, goal.unit)} por comanda`;
    case "cashier_no_difference": return p.denominator ? `${p.numerator} de ${p.denominator} turnos` : "nenhum turno fechado";
    case "waiter_on_time":
    case "grill_on_time":
    case "cook_on_time": return p.actual === null ? "sem itens ainda" : `${formatGoalValue(p.actual, goal.unit)} no tempo`;
    case "waiter_cancellations": return `${formatGoalValue(p.actual, goal.unit)} ${p.actual === 1 ? "cancelamento" : "cancelamentos"}`;
    case "waiter_tabs": return `${formatGoalValue(p.actual, goal.unit)} ${p.actual === 1 ? "comanda" : "comandas"}`;
    default: return formatGoalValue(p.actual, goal.unit);
  }
}

/** Nome do indicador com o N de tempo: "Entrega no tempo (até 5 min)". */
function goalTitle(goal: Goal, data: { deliveryOnTimeMinutes: number; stationLateMinutes: number }) {
  if (goal.indicator === "waiter_on_time" && goal.name === "Entrega no tempo") return `${goal.name} (até ${data.deliveryOnTimeMinutes} min)`;
  if ((goal.indicator === "grill_on_time" || goal.indicator === "cook_on_time") && goal.name.endsWith("no tempo"))
    return `${goal.name.replace(/ no tempo$/, "")} em até ${data.stationLateMinutes} min`;
  return goal.name;
}

/**
 * Metas da equipe (MT-09 a MT-12): a faixa da meta da equipe, os cartões das metas por cargo com uma barra por pessoa
 * (verde quando bate), o filtro por cargo, a semana exibida e o aviso dos bônus gerados, com link para Pagamentos.
 */
export function GoalsScreen() {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<string>("all");
  const goals = useQuery({ queryKey: goalKeys.list, queryFn: () => GoalService.list() });
  const close = useMutation({
    mutationFn: (id: string) => GoalService.update(id, { active: false }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: goalKeys.list }),
  });

  const data = goals.data;
  const team = data?.goals.filter((g) => g.scope === "team") ?? [];
  const individual = data?.goals.filter((g) => g.scope === "role" && (role === "all" || g.role === role)) ?? [];
  const indicators = new Map((data?.indicators ?? []).map((i) => [i.key, i]));

  return (
    <>
      <PageHeader
        title="Equipe"
        actions={
          <Link href="/equipe/metas/nova" className="inline-flex h-12 items-center gap-2 rounded-xl bg-black-800 px-5 font-semibold text-white hover:bg-black-700">
            <PlusIcon className="size-5" /> Nova meta
          </Link>
        }
      />
      <TeamTabs active="/equipe/metas" />

      {goals.error && <Notice tone="error" className="mb-6">{parseApiError(goals.error).firstMessage()}</Notice>}
      {close.error && <Notice tone="error" className="mb-6">{parseApiError(close.error).firstMessage()}</Notice>}
      {goals.isLoading && <p className="text-gray-700">Carregando…</p>}

      {team.map((g) => <TeamBanner key={g.id} goal={g} today={data!.today} onClose={() => close.mutate(g.id)} />)}

      {data && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl">Metas individuais · {weekLabel(data.weekStart, data.weekEnd).replace("Semana", "semana")}</h2>
            <div role="radiogroup" aria-label="Filtrar por cargo" className="flex flex-wrap gap-2">
              {[{ role: "all", label: "Todas" }, ...GOAL_ROLES].map((r) => (
                <button key={r.role} type="button" role="radio" aria-checked={role === r.role} onClick={() => setRole(r.role)}
                  className={cn("h-11 rounded-full px-4 text-sm font-semibold", role === r.role ? "bg-black-800 text-white" : "bg-white ring-1 ring-inset ring-gray-450 hover:bg-gray-200")}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {individual.length === 0 && (
            <Card className="mb-6 text-center text-gray-700">
              {data.goals.length === 0 ? "Nenhuma meta ainda. Crie a primeira em \"Nova meta\"." : "Nenhuma meta para este cargo."}
            </Card>
          )}
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            {individual.map((g) => (
              <GoalCard key={g.id} goal={g} title={goalTitle(g, data)} condition={g.conditionIndicator ? indicators.get(g.conditionIndicator) : undefined}
                onClose={() => close.mutate(g.id)} />
            ))}
          </div>

          {data.recentBonuses.length > 0 && (
            <Notice tone="success">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-start gap-2">
                  <CheckIcon className="mt-0.5 size-5 shrink-0" />
                  <span>
                    {data.recentBonuses.slice(0, 3).map((b) => `${b.staffName} bateu "${b.goalName}" (até ${dayMonth(b.periodEnd)}): bônus de ${formatMoney(b.amountCents)}`).join(" · ")}
                    {data.recentBonuses.some((b) => !b.paid) ? " já está no próximo pagamento." : "."}
                  </span>
                </span>
                <Link href="/equipe/pagamentos" className="font-semibold underline underline-offset-4">Ver pagamentos</Link>
              </div>
            </Notice>
          )}
        </>
      )}
    </>
  );
}

/** MT-09: valor atual, percentual, quanto falta e o prêmio. */
function TeamBanner({ goal, today, onClose }: { goal: Goal; today: string; onClose: () => void }) {
  const actual = goal.teamActual ?? 0;
  const percent = goal.target > 0 ? Math.round((actual / goal.target) * 100) : 0;
  const missing = Math.max(0, goal.target - actual);
  const daysLeft = Math.max(0, Math.round((new Date(goal.periodEnd).getTime() - new Date(today).getTime()) / 86_400_000));
  const periodWord = goal.period === "day" ? "no dia" : goal.period === "month" ? "no mês" : "na semana";

  return (
    <section className="mb-6 grid gap-5 rounded-2xl bg-black-800 p-5 text-white sm:p-6 md:grid-cols-2 md:items-center">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-brand-signal-dark">Meta da equipe</p>
        <h2 className="mt-1 font-display text-2xl sm:text-3xl">{goal.name}: {reais.format(goal.target)}</h2>
        <p className="mt-2 text-sm text-gray-400">
          {goal.bonusCents > 0 ? `Se bater, cada pessoa que trabalhou ${periodWord} ganha ${formatMoney(goal.bonusCents)}.` : "Sem prêmio."}
        </p>
      </div>
      <div>
        <div className="mb-2 flex justify-between text-sm">
          <span>{reais.format(actual)} até agora</span>
          <span className="font-bold">{percent}%</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={goal.name}>
          <div className={cn("h-full rounded-full", percent >= 100 ? "bg-support-green" : "bg-brand-signal-dark")} style={{ width: `${Math.min(100, percent)}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-gray-400">
          <span>{missing > 0 ? `Falta ${reais.format(missing)}${daysLeft > 0 ? ` · ainda ${daysLeft === 1 ? "tem 1 dia" : `tem ${daysLeft} dias`}` : ""}` : "Meta batida!"}</span>
          <button type="button" onClick={onClose} className="underline hover:text-white">Encerrar meta</button>
        </div>
      </div>
    </section>
  );
}

/** MT-10: cargo, meta, prêmio (ou "Condição do bônus") e uma barra por pessoa. */
function GoalCard({ goal, title, condition, onClose }: { goal: Goal; title: string; condition?: GoalIndicator; onClose: () => void }) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">{title}</h3>
          <div className="mt-1.5 flex flex-wrap gap-2 text-xs font-semibold">
            {goal.role && <span className="rounded-full bg-signal-100 px-2.5 py-1 text-signal-700">{ROLE_LABEL[goal.role] ?? goal.role}</span>}
            <span className="rounded-full bg-gray-200 px-2.5 py-1">{goalTargetLabel(goal)}</span>
            {goal.period !== "week" && <span className="rounded-full bg-gray-200 px-2.5 py-1">{goal.period === "day" ? "Por dia" : "No mês"}</span>}
          </div>
        </div>
        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-bold", goal.bonusCents > 0 ? "bg-support-green/10 text-support-green" : "bg-gray-200 text-gray-700")}>
          {goal.bonusCents > 0 ? `Bônus ${formatMoney(goal.bonusCents)}` : "Sem prêmio"}
        </span>
      </div>
      {condition && goal.conditionTarget !== null && (
        <p className="-mt-2 text-xs text-gray-700">
          Condição do bônus: {condition.label.toLowerCase()} {condition.lowerIsBetter ? "até" : "acima de"} {formatGoalValue(goal.conditionTarget, condition.unit)}
        </p>
      )}

      {goal.people.length === 0 && <p className="text-sm text-gray-700">Ninguém com este cargo trabalhou no período.</p>}
      <ul className="flex flex-col gap-4">
        {goal.people.map((p) => {
          const good = p.achieved;
          return (
            <li key={p.staffMemberId}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gray-200 text-[11px] font-bold">{initials(p.name)}</span>
                  <span className="truncate font-medium">{p.name}</span>
                  {p.conditionMet === false && <span className="rounded-full bg-support-ambar-bg px-2 py-0.5 text-[11px] font-bold text-support-ambar">condição não cumprida</span>}
                </span>
                <span className="shrink-0 text-gray-700">
                  {personValue(goal, p)} · <strong className={good ? "text-support-green" : "text-black-800"}>{p.percent}%</strong>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-300" role="progressbar" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.name}: ${p.percent}%`}>
                <div className={cn("h-full rounded-full", good ? "bg-support-green" : "bg-signal-600")} style={{ width: `${Math.min(100, p.percent)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto flex justify-end">
        <button type="button" onClick={onClose} className="text-xs font-semibold text-gray-700 underline hover:text-black-800">Encerrar meta</button>
      </div>
    </Card>
  );
}

export function indicatorLabel(indicators: GoalIndicator[], key: GoalIndicatorKey | null) {
  return indicators.find((i) => i.key === key)?.label ?? "";
}
