"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { CheckIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { GoalIndicator, GoalIndicatorKey, GoalPeriod, GoalPreview } from "@/lib/api/types/workforce";
import { formatMoney, parseMoney } from "@/lib/money";
import { GoalService } from "@/lib/services/GoalService";
import { StaffService } from "@/lib/services/StaffService";
import { cn } from "@/lib/utils";

import { formatGoalValue, GOAL_ROLES, goalKeys } from "./goals-screen";
import { staffKeys } from "./staff-screen";
import { formatDays } from "./shared";

type Who = (typeof GOAL_ROLES)[number]["role"] | "team";

const PERIODS: { period: GoalPeriod; label: string }[] = [
  { period: "day", label: "Dia" },
  { period: "week", label: "Semana" },
  { period: "month", label: "Mês" },
];

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/** "R$ 600,00" / "90" / "1,5" → número. */
function parseNumber(text: string) {
  const clean = text.replace(/[^\d,.-]/g, "");
  if (!clean) return null;
  const value = Number(clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean);
  return Number.isFinite(value) ? value : null;
}

/** Unidade ao lado do campo da meta (MT-15). */
function unitHint(indicator: GoalIndicator | undefined) {
  switch (indicator?.unit) {
    case "money_per_day": return "por dia";
    case "money": return "no período";
    case "percent": return "% no tempo";
    case "per_tab": return "por comanda";
    case "count": return indicator.lowerIsBetter ? "no máximo" : "no período";
    default: return "";
  }
}

/**
 * Nova meta (MT-13 a MT-16): 1 · para quem (cargo ou equipe toda; todos do cargo ou pessoas escolhidas),
 * 2 · o que medir (indicadores do cargo), 3 · meta e prêmio (valor, período, bônus, condição e ranking).
 * O quadro "Como fica" mostra a meta de cada pessoa e a média recente.
 */
export function GoalForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const goals = useQuery({ queryKey: goalKeys.list, queryFn: () => GoalService.list() });
  const staff = useQuery({ queryKey: staffKeys.list, queryFn: () => StaffService.list() });

  const [who, setWho] = useState<Who>("waiter");
  const [selectMode, setSelectMode] = useState<"all" | "selected">("all");
  const [members, setMembers] = useState<string[]>([]);
  const [indicatorKey, setIndicatorKey] = useState<GoalIndicatorKey>("waiter_sales");
  const [target, setTarget] = useState("");
  const [period, setPeriod] = useState<GoalPeriod>("week");
  const [bonus, setBonus] = useState("");
  const [conditionKey, setConditionKey] = useState<GoalIndicatorKey | "">("");
  const [conditionTarget, setConditionTarget] = useState("");
  const [tip, setTip] = useState("");
  const [ranking, setRanking] = useState(false);

  const indicators = goals.data?.indicators ?? [];
  const available = indicators.filter((i) => (who === "team" ? i.scope === "team" : i.role === who));
  const indicator = available.find((i) => i.key === indicatorKey) ?? available[0];
  const conditions = indicators.filter((i) => who !== "team" && i.role === who && i.key !== indicator?.key);
  const condition = conditions.find((i) => i.key === conditionKey);
  const people = (staff.data?.items ?? []).filter((m) => m.status !== "inactive" && who !== "team" && m.roles.includes(who));

  // Ao trocar o cargo, volta para o primeiro indicador dele e limpa a escolha de pessoas.
  useEffect(() => {
    if (available.length > 0 && !available.some((i) => i.key === indicatorKey)) setIndicatorKey(available[0].key);
    setMembers([]);
    setSelectMode("all");
    setConditionKey("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [who, indicators.length]);

  const targetValue = parseNumber(target);
  const bonusCents = bonus.trim() ? parseMoney(bonus) : 0;
  const conditionValue = parseNumber(conditionTarget);

  const previewInput = useMemo(() => indicator && targetValue !== null ? {
    scope: indicator.scope,
    role: indicator.role,
    appliesTo: selectMode,
    memberIds: selectMode === "selected" ? members : null,
    indicator: indicator.key,
    target: targetValue,
    period,
  } : null, [indicator, targetValue, selectMode, members, period]);

  const preview = useQuery({
    queryKey: ["goals", "preview", previewInput],
    queryFn: () => GoalService.preview(previewInput!),
    enabled: !!previewInput,
  });

  const save = useMutation({
    mutationFn: () => GoalService.create({
      scope: indicator!.scope,
      role: indicator!.role,
      appliesTo: selectMode,
      memberIds: selectMode === "selected" ? members : null,
      indicator: indicator!.key,
      target: targetValue ?? 0,
      period,
      bonusCents: bonusCents ?? 0,
      conditionIndicator: condition ? condition.key : null,
      conditionTarget: condition ? conditionValue : null,
      tip: tip.trim() || null,
      rankingEnabled: ranking,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: goalKeys.list });
      router.push("/equipe/metas");
    },
  });
  const error = save.error ? parseApiError(save.error) : null;
  const fields = error?.fieldErrors() ?? {};

  const invalid = !indicator || targetValue === null || targetValue < 0 || bonusCents === null || (bonusCents ?? 0) < 0
    || (selectMode === "selected" && members.length === 0) || (!!condition && conditionValue === null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!invalid) save.mutate();
  }

  const roleLabel = who === "team" ? "pessoa" : GOAL_ROLES.find((r) => r.role === who)!.label.toLowerCase();

  return (
    <>
      <PageHeader title="Nova meta" />
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="mb-3 text-sm font-semibold text-gray-700">1 · Para quem</h2>
            <div role="radiogroup" aria-label="Cargo" className="flex flex-wrap gap-2">
              {[...GOAL_ROLES, { role: "team" as const, label: "Equipe toda" }].map((r) => (
                <Chip key={r.role} active={who === r.role} onClick={() => setWho(r.role)}>{r.label}</Chip>
              ))}
            </div>
            {who !== "team" && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-sm text-gray-700">Vale para:</span>
                <Chip active={selectMode === "all"} onClick={() => setSelectMode("all")}>Todos ({people.length})</Chip>
                <Chip active={selectMode === "selected"} onClick={() => setSelectMode("selected")}>Escolher pessoas</Chip>
              </div>
            )}
            {who !== "team" && selectMode === "selected" && (
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pessoas">
                {people.length === 0 && <p className="text-sm text-gray-700">Ninguém com este cargo.</p>}
                {people.map((m) => {
                  const on = members.includes(m.id);
                  return (
                    <button key={m.id} type="button" aria-pressed={on} onClick={() => setMembers((list) => on ? list.filter((x) => x !== m.id) : [...list, m.id])}
                      className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 ring-inset",
                        on ? "bg-signal-100 ring-black-800" : "ring-gray-450 hover:bg-gray-200")}>
                      {on && <CheckIcon className="size-4" />} {m.name}
                    </button>
                  );
                })}
              </div>
            )}
            {fields.memberIds && <p className="mt-2 text-sm text-support-red">{fields.memberIds}</p>}
          </Card>

          <Card>
            <h2 className="mb-3 text-sm font-semibold text-gray-700">2 · O que medir</h2>
            <div role="radiogroup" aria-label="Indicador" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {available.map((i) => {
                const on = indicator?.key === i.key;
                return (
                  <button key={i.key} type="button" role="radio" aria-checked={on} onClick={() => setIndicatorKey(i.key)}
                    className={cn("flex items-start gap-3 rounded-xl p-4 text-left ring-1 ring-inset", on ? "bg-signal-100 ring-2 ring-black-800" : "ring-gray-450 hover:bg-gray-200")}>
                    <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ring-2", on ? "ring-black-800" : "ring-gray-450")}>
                      {on && <span className="size-2.5 rounded-full bg-black-800" />}
                    </span>
                    <span>
                      <span className="block font-semibold">{i.label}</span>
                      <span className="block text-sm text-gray-700">{i.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {fields.indicator && <p className="mt-2 text-sm text-support-red">{fields.indicator}</p>}
          </Card>

          <Card>
            <h2 className="mb-3 text-sm font-semibold text-gray-700">3 · Meta e prêmio</h2>
            <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
              <Field label={`Meta (${unitHint(indicator)})`} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)}
                placeholder={indicator?.unit === "money_per_day" ? "600,00" : indicator?.unit === "percent" ? "90" : indicator?.unit === "money" ? "20.000,00" : "1,5"}
                error={fields.target} />
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Período</span>
                <div role="radiogroup" aria-label="Período" className="flex gap-2">
                  {PERIODS.map((p) => <Chip key={p.period} active={period === p.period} onClick={() => setPeriod(p.period)}>{p.label}</Chip>)}
                </div>
              </div>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Bônus ao bater a meta (R$)" inputMode="decimal" placeholder="40,00" value={bonus} onChange={(e) => setBonus(e.target.value)}
                hint={who === "team" ? "Cada pessoa que trabalhou no período ganha este valor." : "Entra como extra no pagamento do período."} error={fields.bonusCents} />
              {conditions.length > 0 && (
                <SelectField label="Só vale se também bater" value={conditionKey} onChange={(v) => setConditionKey(v as GoalIndicatorKey | "")}>
                  <option value="">Sem condição</option>
                  {conditions.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </SelectField>
              )}
            </div>
            {condition && (
              <div className="mt-4 max-w-xs">
                <Field label={`${condition.label}: ${condition.lowerIsBetter ? "no máximo" : "pelo menos"}${condition.unit === "percent" ? " (%)" : ""}`}
                  inputMode="decimal" value={conditionTarget} onChange={(e) => setConditionTarget(e.target.value)} placeholder={condition.unit === "percent" ? "85" : "0"}
                  error={fields.conditionIndicator} />
              </div>
            )}
            <div className="mt-4">
              <Field label="Dica para o app (opcional)" placeholder="Ex.: Sugira uma bebida ao anotar" value={tip} onChange={(e) => setTip(e.target.value)} maxLength={120} />
            </div>
            {who !== "team" && (
              <label className="mt-4 flex items-center gap-3">
                <button type="button" role="switch" aria-checked={ranking} onClick={() => setRanking((r) => !r)}
                  className={cn("relative h-7 w-12 shrink-0 rounded-full transition", ranking ? "bg-support-green" : "bg-gray-450")}>
                  <span className={cn("absolute top-0.5 size-6 rounded-full bg-white shadow transition", ranking ? "left-[1.375rem]" : "left-0.5")} />
                </button>
                <span className="text-sm">Mostrar ranking entre as pessoas do cargo no app</span>
              </label>
            )}
          </Card>

          {error && Object.keys(fields).length === 0 && <Notice tone="error">{error.firstMessage()}</Notice>}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" size="lg" onClick={() => router.push("/equipe/metas")}>Cancelar</Button>
            <Button type="submit" size="lg" loading={save.isPending} disabled={invalid}>
              {!save.isPending && <CheckIcon className="size-5" />} Criar meta
            </Button>
          </div>
        </div>

        <HowItLooks indicator={indicator} roleLabel={roleLabel} targetValue={targetValue} period={period} bonusCents={bonusCents ?? 0}
          condition={condition} conditionValue={conditionValue} preview={preview.data} loading={preview.isFetching} isTeam={who === "team"} />
      </form>
    </>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={active} onClick={onClick}
      className={cn("h-11 rounded-full px-4 text-sm font-semibold", active ? "bg-black-800 text-white" : "bg-white ring-1 ring-inset ring-gray-450 hover:bg-gray-200")}>
      {children}
    </button>
  );
}

/** MT-16: o que a meta significa para cada pessoa e a média recente. */
function HowItLooks({ indicator, roleLabel, targetValue, period, bonusCents, condition, conditionValue, preview, loading, isTeam }: {
  indicator?: GoalIndicator;
  roleLabel: string;
  targetValue: number | null;
  period: GoalPeriod;
  bonusCents: number;
  condition?: GoalIndicator;
  conditionValue: number | null;
  preview?: GoalPreview;
  loading: boolean;
  isTeam: boolean;
}) {
  const periodWord = period === "day" ? "no dia" : period === "month" ? "no mês" : "na semana";
  const avgPeriod = period === "day" ? "por dia" : period === "month" ? "por mês" : "por semana";

  let summary = "Escolha o indicador e o valor da meta.";
  if (indicator && targetValue !== null) {
    if (indicator.key === "waiter_sales") summary = `Cada ${roleLabel} precisa vender ${reais.format(targetValue)} por dia trabalhado ${periodWord}.`;
    else if (isTeam) summary = `A equipe precisa faturar ${reais.format(targetValue)} ${periodWord}.`;
    else summary = `Cada ${roleLabel} precisa chegar a ${indicator.lowerIsBetter ? "no máximo " : ""}${formatGoalValue(targetValue, indicator.unit)}${indicator.unit === "per_tab" ? " por comanda" : ""} ${periodWord}.`;
  }

  return (
    <Card className="lg:sticky lg:top-6">
      <h2 className="mb-3 font-display text-xl">Como fica</h2>
      <p className="mb-4">{summary}</p>

      {indicator?.key === "waiter_sales" && preview && preview.people.length > 0 && (
        <ul className="mb-4 flex flex-col gap-2 rounded-xl bg-gray-200 p-4 text-sm">
          {preview.people.map((p) => (
            <li key={p.staffMemberId}>
              <strong>{p.name}</strong> trabalhou {formatDays(p.days)} {p.days === 1 ? "dia" : "dias"} → meta de {reais.format(p.target)}
            </li>
          ))}
        </ul>
      )}
      {!isTeam && indicator?.key !== "waiter_sales" && preview && preview.people.length > 0 && (
        <p className="mb-4 text-sm text-gray-700">Vale para {preview.people.map((p) => p.name).join(", ")}.</p>
      )}

      {bonusCents > 0 && (
        <p className="mb-4 text-sm text-gray-700">
          {isTeam ? "Se bater, cada pessoa que trabalhou ganha " : "Quem bater a meta"}
          {!isTeam && condition && conditionValue !== null ? `, com ${condition.label.toLowerCase()} ${condition.lowerIsBetter ? "até" : "acima de"} ${formatGoalValue(conditionValue, condition.unit)},` : ""}
          {isTeam ? <strong>{formatMoney(bonusCents)}</strong> : <> ganha <strong>{formatMoney(bonusCents)}</strong></>} no pagamento {period === "day" ? "do dia" : period === "month" ? "do mês" : "da semana"}.
        </p>
      )}

      {loading && <p className="text-xs text-gray-700">Calculando…</p>}
      {preview && indicator && (
        <p className="text-xs text-gray-700">
          {preview.recentAverage === null
            ? `Ainda não há dados das últimas ${preview.recentWeeks} semanas para comparar.`
            : indicator.key === "waiter_sales"
              ? `Nas últimas ${preview.recentWeeks} semanas, a média foi ${reais.format(preview.recentAverage)} por dia trabalhado.`
              : indicator.unit === "percent" || indicator.unit === "per_tab"
                ? `Nas últimas ${preview.recentWeeks} semanas, a média foi ${formatGoalValue(preview.recentAverage, indicator.unit)}${indicator.unit === "per_tab" ? " por comanda" : ""}.`
                : `Nas últimas ${preview.recentWeeks} semanas, a média foi ${formatGoalValue(preview.recentAverage, indicator.unit)} ${avgPeriod}${isTeam ? "" : " por pessoa"}.`}
        </p>
      )}
    </Card>
  );
}
