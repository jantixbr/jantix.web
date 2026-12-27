"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { roleLabel } from "@/components/gestao/pin-panel";
import { Kpi } from "@/components/estoque/shared";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, XIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { AttendanceDay, StaffMonthResponse } from "@/lib/api/types/workforce";
import { formatMoney, parseMoney } from "@/lib/money";
import { StaffService } from "@/lib/services/StaffService";
import { WorkforceService } from "@/lib/services/WorkforceService";
import { cn } from "@/lib/utils";

import { initials } from "./staff-screen";
import { ATTENDANCE, dayMonth, FREQUENCY_LABELS, formatDays, METHOD_LABELS, openPdf, workforceKeys } from "./shared";

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "2026-12-01" → "2026-11-01" (delta -1). */
function shiftMonth(iso: string, delta: number) {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

/**
 * Detalhe do funcionário (FP-28 a FP-32): cargo, diária e frequência; dias, ganho e vales do mês e o que tem a receber
 * agora; calendário do mês; lançar vale ou extra; histórico de pagamentos com o recibo.
 */
export function StaffDetail({ memberId }: { memberId: string }) {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState<string | undefined>(undefined);
  const detail = useQuery({ queryKey: workforceKeys.month(memberId, month), queryFn: () => WorkforceService.month(memberId, month) });

  const deactivate = useMutation({
    mutationFn: (status: "active" | "inactive") => StaffService.update(memberId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
      queryClient.invalidateQueries({ queryKey: ["staff"] });
    },
  });
  const receipt = useMutation({
    mutationFn: (paymentId: string) => WorkforceService.receipt(paymentId),
    onSuccess: (blob, paymentId) => openPdf(blob, `recibo-${paymentId}.pdf`),
  });
  const removeAdjustment = useMutation({
    mutationFn: (id: string) => WorkforceService.deleteAdjustment(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.all }),
  });

  const d = detail.data;
  const monthName = d ? MONTHS[Number(d.month.slice(5, 7)) - 1] : "";
  const isCurrentMonth = d ? d.today.slice(0, 7) === d.month.slice(0, 7) : true;
  const openAdjustments = d?.adjustments.filter((a) => !a.paymentId) ?? [];

  return (
    <>
      <PageHeader
        title="Funcionário"
        actions={
          <Link href="/equipe" className="inline-flex h-12 items-center gap-2 rounded-xl px-4 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
            <ArrowLeftIcon className="size-5" /> Voltar para a equipe
          </Link>
        }
      />
      {detail.error && <Notice tone="error" className="mb-6">{parseApiError(detail.error).firstMessage()}</Notice>}
      {deactivate.error && <Notice tone="error" className="mb-6">{parseApiError(deactivate.error).firstMessage()}</Notice>}
      {receipt.error && <Notice tone="error" className="mb-6">Não foi possível gerar o recibo. Tente de novo.</Notice>}
      {detail.isLoading && <p className="text-gray-700">Carregando…</p>}

      {d && (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-signal-500 font-display text-2xl text-black-900">{initials(d.name)}</span>
              <div>
                <h2 className="font-display text-3xl">{d.name}</h2>
                <div className="mt-1 flex flex-wrap gap-2 text-sm font-semibold">
                  <span className="rounded-full bg-signal-100 px-2.5 py-0.5 text-signal-700">{roleLabel(d.roles)}</span>
                  <span className="rounded-full bg-gray-200 px-2.5 py-0.5">{d.dailyRateCents === null ? "Sem diária" : `${formatMoney(d.dailyRateCents)} por dia`}</span>
                  {d.frequency && <span className="rounded-full bg-gray-200 px-2.5 py-0.5">Recebe por {FREQUENCY_LABELS[d.frequency].toLowerCase()}</span>}
                  {d.status === "inactive" && <span className="rounded-full bg-support-red/10 px-2.5 py-0.5 text-support-red">Inativo</span>}
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <Link href={`/equipe/${memberId}/editar`} className="inline-flex h-12 items-center rounded-xl px-5 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">Editar</Link>
              <Button variant={d.status === "inactive" ? "secondary" : "danger"} size="lg" loading={deactivate.isPending}
                onClick={() => deactivate.mutate(d.status === "inactive" ? "active" : "inactive")}>
                {d.status === "inactive" ? "Reativar" : "Desativar"}
              </Button>
            </div>
          </div>

          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label={`Dias em ${monthName}`} value={formatDays(d.daysWorked)} hint={isCurrentMonth ? `De 1 a ${dayMonth(d.today)}` : undefined} />
            <Kpi label="Ganho no mês" value={formatMoney(d.earnedCents)}
              hint={d.dailyRateCents !== null ? `${formatDays(d.daysWorked)} dias × ${formatMoney(d.dailyRateCents)}` : undefined} />
            <Kpi label="Vales no mês" value={formatMoney(d.advancesCents)} tone={d.advancesCents > 0 ? "danger" : "default"}
              hint={d.advancesCents > 0 ? "Descontados no pagamento" : undefined} />
            <Kpi label="A receber agora" value={formatMoney(d.dueNowCents)} hint="Dias ainda não pagos, com vales e extras" />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
            <MonthCalendar detail={d} onMonth={(delta) => setMonth(shiftMonth(d.month, delta))} />

            <div className="flex flex-col gap-6">
              <AdjustmentForm staffMemberId={memberId} onSaved={() => queryClient.invalidateQueries({ queryKey: workforceKeys.all })} />

              {openAdjustments.length > 0 && (
                <Card>
                  <h3 className="mb-3 font-display text-lg">Para o próximo pagamento</h3>
                  {removeAdjustment.error && <Notice tone="error" className="mb-3">{parseApiError(removeAdjustment.error).firstMessage()}</Notice>}
                  <ul className="flex flex-col divide-y divide-gray-400">
                    {openAdjustments.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{a.kind === "advance" ? "Vale" : a.kind === "bonus" ? "Bônus" : "Extra"} · {a.reason}</p>
                          <p className="text-xs text-gray-700">{dayMonth(a.date)}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className={cn("font-semibold tabular-nums", a.kind === "advance" ? "text-support-red" : "text-support-green")}>
                            {a.kind === "advance" ? "− " : "+ "}{formatMoney(a.amountCents)}
                          </span>
                          {!a.fromGoal && (
                            <button type="button" onClick={() => removeAdjustment.mutate(a.id)} disabled={removeAdjustment.isPending}
                              aria-label="Apagar" className="rounded p-1 text-gray-700 hover:bg-gray-200"><XIcon className="size-4" /></button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              <Card>
                <h3 className="mb-3 font-display text-lg">Pagamentos</h3>
                {d.payments.length === 0 && <p className="text-sm text-gray-700">Nenhum pagamento ainda.</p>}
                <ul className="flex flex-col divide-y divide-gray-400">
                  {d.payments.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => receipt.mutate(p.id)} className="flex w-full items-start justify-between gap-3 py-3 text-left hover:bg-gray-100" title="Baixar recibo">
                        <div>
                          <p className="font-semibold">{dayMonth(p.periodStart)} a {dayMonth(p.periodEnd)} · {formatDays(p.days)} {p.days === 1 ? "dia" : "dias"}</p>
                          <p className="text-xs text-gray-700">
                            Pago em {new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(new Date(p.paidAt))} · {METHOD_LABELS[p.method]} · <span className="underline">recibo</span>
                          </p>
                        </div>
                        <span className="font-display text-lg tabular-nums">{formatMoney(p.totalCents)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** FP-30: calendário do mês com os dias trabalhados e hoje em destaque. */
function MonthCalendar({ detail, onMonth }: { detail: StaffMonthResponse; onMonth: (delta: number) => void }) {
  const [y, m] = detail.month.split("-").map(Number);
  const firstWeekday = (new Date(y, m - 1, 1).getDay() + 6) % 7; // segunda = 0
  const cells: (AttendanceDay | null)[] = [...Array(firstWeekday).fill(null), ...detail.days];

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onMonth(-1)} aria-label="Mês anterior" className="rounded-lg p-2 hover:bg-gray-200"><ArrowLeftIcon className="size-5" /></button>
          <h3 className="font-display text-xl">{MONTHS[m - 1][0].toUpperCase() + MONTHS[m - 1].slice(1)} de {y}</h3>
          <button type="button" onClick={() => onMonth(1)} aria-label="Próximo mês" className="rounded-lg p-2 hover:bg-gray-200"><ArrowRightIcon className="size-5" /></button>
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          {(["worked", "half", "absent", "day_off"] as const).map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5"><span className={cn("size-3 rounded ring-1 ring-inset", ATTENDANCE[s].legend)} aria-hidden /> {ATTENDANCE[s].label}</span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center sm:gap-2">
        {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((w) => <span key={w} className="pb-1 text-xs font-semibold text-gray-700">{w}</span>)}
        {cells.map((day, i) => {
          if (!day) return <span key={`empty-${i}`} />;
          const meta = day.status ? ATTENDANCE[day.status] : null;
          const future = day.date > detail.today;
          return (
            <span key={day.date} aria-label={`${day.date.slice(8)}: ${meta?.label ?? (future ? "ainda não chegou" : "sem marcação")}`}
              className={cn("flex h-11 items-center justify-center rounded-xl text-sm font-semibold sm:h-12",
                meta ? meta.cell : future ? "text-gray-600 ring-1 ring-inset ring-gray-400" : "bg-gray-100 text-gray-700",
                day.date === detail.today && "ring-2 ring-black-800")}>
              {Number(day.date.slice(8))}
            </span>
          );
        })}
      </div>
    </Card>
  );
}

/** FP-31: vale (desconta) ou extra (soma), com valor e motivo. */
function AdjustmentForm({ staffMemberId, onSaved }: { staffMemberId: string; onSaved: () => void }) {
  const [kind, setKind] = useState<"advance" | "extra">("advance");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saved, setSaved] = useState(false);
  const cents = parseMoney(amount);

  const save = useMutation({
    mutationFn: () => WorkforceService.createAdjustment({ staffMemberId, kind, amountCents: cents ?? 0, reason: reason.trim() || (kind === "advance" ? "Vale" : "Extra") }),
    onSuccess: () => {
      setAmount("");
      setReason("");
      setSaved(true);
      onSaved();
    },
  });
  const error = save.error ? parseApiError(save.error) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    save.mutate();
  }

  return (
    <Card>
      <h3 className="mb-4 font-display text-lg">Lançar vale ou extra</h3>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Tipo" className="flex gap-2">
          {([["advance", "Vale (desconta)"], ["extra", "Extra (soma)"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={cn("h-11 rounded-full px-4 text-sm font-semibold", kind === k ? "bg-black-800 text-white" : "ring-1 ring-inset ring-gray-450 hover:bg-gray-200")}>
              {label}
            </button>
          ))}
        </div>
        <Field label="Valor (R$)" inputMode="decimal" placeholder="50,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label="Motivo" placeholder={kind === "advance" ? "Adiantamento" : "Ficou até o fechamento"} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={160} />
        {error && <Notice tone="error">{error.firstMessage()}</Notice>}
        {saved && <Notice tone="success">Lançado. Entra no próximo pagamento.</Notice>}
        <Button type="submit" size="lg" loading={save.isPending} disabled={!cents || cents <= 0}>
          {!save.isPending && <CheckIcon className="size-5" />} Lançar
        </Button>
      </form>
    </Card>
  );
}
