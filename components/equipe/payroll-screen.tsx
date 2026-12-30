"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { roleLabel } from "@/components/gestao/pin-panel";
import { Kpi } from "@/components/estoque/shared";
import { Button } from "@/components/ui/button";
import { Dialog, SelectField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { BanknoteIcon, ChartIcon, CheckIcon, DownloadIcon, PixIcon, PlusIcon, XIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { Adjustment, PayrollRow, StaffPaymentMethod } from "@/lib/api/types/workforce";
import { formatMoney, parseMoney } from "@/lib/money";
import { StaffService } from "@/lib/services/StaffService";
import { WorkforceService } from "@/lib/services/WorkforceService";
import { cn } from "@/lib/utils";

import { initials, staffKeys } from "./staff-screen";
import { dayMonth, FREQUENCY_LABELS, formatDays, METHOD_LABELS, openPdf, TeamTabs, WeekPicker, workforceKeys } from "./shared";

/**
 * Pagamento da semana (FP-21 a FP-27): total, já pago e falta pagar; por pessoa, dias × diária, vales e extras
 * (com o motivo) e o valor a pagar. "Pagar" escolhe Pix ou dinheiro; "Pagar todos" paga quem está a pagar.
 * Cada pagamento vira uma despesa "Funcionários" no financeiro (FP-25). Quem recebe por quinzena ou mês aparece como
 * "acumulando" até o período fechar (FP-27).
 */
export function PayrollScreen() {
  const queryClient = useQueryClient();
  const [start, setStart] = useState<string | undefined>(undefined);
  const payroll = useQuery({ queryKey: workforceKeys.payroll(start), queryFn: () => WorkforceService.payroll(start) });
  const [paying, setPaying] = useState<PayrollRow | "all" | null>(null);
  const [adjusting, setAdjusting] = useState<string | null | undefined>(undefined);
  const [done, setDone] = useState<string | null>(null);

  const receipts = useMutation({
    mutationFn: (weekStart: string) => WorkforceService.weekReceipts(weekStart),
    onSuccess: (blob, weekStart) => openPdf(blob, `recibos-${weekStart}.pdf`),
  });
  const receipt = useMutation({
    mutationFn: (paymentId: string) => WorkforceService.receipt(paymentId),
    onSuccess: (blob, paymentId) => openPdf(blob, `recibo-${paymentId}.pdf`),
  });
  const removeAdjustment = useMutation({
    mutationFn: (id: string) => WorkforceService.deleteAdjustment(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workforceKeys.all }),
  });

  const data = payroll.data;
  const due = data?.rows.filter((r) => r.status === "due" && r.totalCents > 0) ?? [];
  const dueTotal = due.reduce((sum, r) => sum + r.totalCents, 0);
  const hasPayments = data?.rows.some((r) => r.paidThisWeek.length > 0) ?? false;

  return (
    <>
      <PageHeader
        title="Equipe"
        actions={
          <Button variant="secondary" size="lg" disabled={!data || !hasPayments} loading={receipts.isPending}
            onClick={() => data && receipts.mutate(data.start)} title={hasPayments ? undefined : "Nenhum pagamento nesta semana"}>
            {!receipts.isPending && <DownloadIcon className="size-5" />} Baixar recibos
          </Button>
        }
      />
      <TeamTabs active="/equipe/pagamentos" />

      {payroll.error && <Notice tone="error" className="mb-6">{parseApiError(payroll.error).firstMessage()}</Notice>}
      {(receipts.error || receipt.error) && <Notice tone="error" className="mb-6">Não foi possível gerar o recibo. Tente de novo.</Notice>}
      {removeAdjustment.error && <Notice tone="error" className="mb-6">{parseApiError(removeAdjustment.error).firstMessage()}</Notice>}
      {done && <Notice tone="success" className="mb-6">{done}</Notice>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label="Total da semana" value={data ? formatMoney(data.totalCents) : "…"} hint={data ? `${formatDays(data.totalDays)} dias trabalhados` : undefined} />
        <Kpi label="Já pago" value={data ? formatMoney(data.paidCents) : "…"} tone="good"
          hint={data ? `${data.paidPeople} ${data.paidPeople === 1 ? "pessoa" : "pessoas"}` : undefined} />
        <Kpi label="Falta pagar" value={data ? formatMoney(data.dueCents) : "…"}
          hint={data ? `${data.duePeople} ${data.duePeople === 1 ? "pessoa" : "pessoas"}` : undefined} />
      </div>

      <Card className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 pb-3">
          <h2 className="font-display text-xl">Pagamento da semana</h2>
          {data && <WeekPicker start={data.start} end={data.end} onChange={(s) => { setStart(s); setDone(null); }} />}
        </div>
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[52rem] text-sm">
            <thead>
              <tr className="border-y border-gray-400 text-left text-xs text-gray-700">
                <th className="px-5 py-3 font-semibold">Funcionário</th>
                <th className="py-3 text-right font-semibold">Dias × diária</th>
                <th className="py-3 text-right font-semibold">Valor dos dias</th>
                <th className="py-3 text-right font-semibold">Vales e extras</th>
                <th className="py-3 text-right font-semibold">A pagar</th>
                <th className="px-5 py-3 text-right font-semibold"><span className="sr-only">Ação</span></th>
              </tr>
            </thead>
            <tbody>
              {payroll.isLoading && <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-700">Carregando…</td></tr>}
              {data?.rows.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-700">Nada a pagar nesta semana. Cadastre a diária de cada pessoa na edição do funcionário.</td></tr>
              )}
              {data?.rows.map((r) => (
                <tr key={r.staffMemberId} className="border-b border-gray-400 align-top last:border-0">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gray-200 text-xs font-bold">{initials(r.name)}</span>
                      <div className="min-w-0">
                        <p className="font-semibold">{r.name}</p>
                        <p className="text-xs text-gray-700">{roleLabel(r.roles)}{r.frequency && r.frequency !== "weekly" && ` · por ${FREQUENCY_LABELS[r.frequency].toLowerCase()}`}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 text-right tabular-nums">
                    {r.days > 0 ? (r.dailyRateCents !== null ? `${formatDays(r.days)} × ${formatMoney(r.dailyRateCents)}` : `${formatDays(r.days)} dias`) : "—"}
                    {r.periodStart && r.periodStart < data.start && <p className="text-xs text-gray-700">desde {dayMonth(r.periodStart)}</p>}
                  </td>
                  <td className="py-3 text-right tabular-nums">{r.daysCents > 0 ? formatMoney(r.daysCents) : "—"}</td>
                  <td className="py-3 text-right">
                    {r.adjustments.length === 0 ? <span className="text-gray-700">—</span> : (
                      <ul className="flex flex-col items-end gap-1">
                        {r.adjustments.map((a) => (
                          <AdjustmentLine key={a.id} adjustment={a} disabled={removeAdjustment.isPending} onRemove={() => removeAdjustment.mutate(a.id)} />
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="py-3 text-right font-display text-lg tabular-nums">
                    {r.status === "paid" ? formatMoney(r.paidThisWeek.reduce((s, p) => s + p.totalCents, 0)) : formatMoney(Math.max(r.totalCents, 0))}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <RowAction row={r} onPay={() => { setDone(null); setPaying(r); }} onReceipt={(id) => receipt.mutate(id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-400 p-5">
          <button type="button" onClick={() => setAdjusting(null)} className="inline-flex h-11 items-center gap-2 font-semibold underline underline-offset-4 hover:text-gray-700">
            <PlusIcon className="size-5" /> Lançar vale ou extra
          </button>
          <Button size="lg" disabled={due.length === 0} onClick={() => { setDone(null); setPaying("all"); }}>
            <BanknoteIcon className="size-5" /> Pagar todos · {formatMoney(dueTotal)}
          </Button>
        </div>
      </Card>

      <Notice tone="info" className="mt-6">
        <span className="inline-flex items-center gap-2"><ChartIcon className="size-5 shrink-0" /> Cada pagamento entra sozinho no financeiro como despesa do tipo Funcionários.</span>
      </Notice>

      {paying && data && (
        <PayDialog
          weekStart={data.start}
          row={paying === "all" ? null : paying}
          count={due.length}
          totalCents={paying === "all" ? dueTotal : paying.totalCents}
          onClose={() => setPaying(null)}
          onPaid={(message) => {
            setPaying(null);
            setDone(message);
            queryClient.invalidateQueries({ queryKey: workforceKeys.all });
          }}
        />
      )}
      {adjusting !== undefined && data && (
        <AdjustmentDialog
          initialStaffId={adjusting}
          onClose={() => setAdjusting(undefined)}
          onSaved={() => {
            setAdjusting(undefined);
            queryClient.invalidateQueries({ queryKey: workforceKeys.all });
          }}
        />
      )}
    </>
  );
}

function AdjustmentLine({ adjustment: a, onRemove, disabled }: { adjustment: Adjustment; onRemove: () => void; disabled: boolean }) {
  const advance = a.kind === "advance";
  const label = a.kind === "advance" ? `Vale em ${dayMonth(a.date)}` : a.kind === "bonus" ? a.reason : `Extra: ${a.reason}`;
  return (
    <li className="flex items-start gap-1.5 text-right">
      <div>
        <p className={cn("font-semibold tabular-nums", advance ? "text-support-red" : "text-support-green")}>{advance ? "− " : "+ "}{formatMoney(a.amountCents)}</p>
        <p className="max-w-56 text-xs text-gray-700">{advance && a.reason !== "Vale" ? `${label} · ${a.reason}` : label}</p>
      </div>
      {!a.fromGoal && (
        <button type="button" onClick={onRemove} disabled={disabled} aria-label={`Apagar ${advance ? "vale" : "extra"} de ${formatMoney(a.amountCents)}`}
          className="rounded p-1 text-gray-700 hover:bg-gray-200"><XIcon className="size-3.5" /></button>
      )}
    </li>
  );
}

function RowAction({ row, onPay, onReceipt }: { row: PayrollRow; onPay: () => void; onReceipt: (paymentId: string) => void }) {
  const last = row.paidThisWeek[0];
  if (row.status === "paid" && last)
    return (
      <button type="button" onClick={() => onReceipt(last.id)} className="inline-flex flex-col items-end rounded-lg px-2 py-1 hover:bg-gray-200" title="Baixar recibo">
        <span className="inline-flex rounded-full bg-support-green/10 px-2.5 py-1 text-xs font-bold text-support-green">
          Pago · {METHOD_LABELS[last.method]} {new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(new Date(last.paidAt))}
        </span>
        <span className="mt-0.5 text-xs text-gray-700 underline">recibo</span>
      </button>
    );
  if (row.status === "accumulating")
    return (
      <div className="flex flex-col items-end gap-1">
        <span className="inline-flex rounded-full bg-support-blue-bg px-2.5 py-1 text-xs font-bold text-support-blue">Acumulando</span>
        {row.totalCents > 0 && <button type="button" onClick={onPay} className="text-xs font-semibold underline">Pagar mesmo assim</button>}
      </div>
    );
  if (row.status === "due" && row.totalCents > 0) return <Button variant="secondary" onClick={onPay}>Pagar</Button>;
  if (row.totalCents < 0) return <span className="text-xs font-semibold text-support-red">Vales passam do valor</span>;
  return <span className="text-gray-700">—</span>;
}

const METHODS: { method: StaffPaymentMethod; label: string; hint: string; icon: typeof PixIcon }[] = [
  { method: "pix", label: "Pix", hint: "Transferência", icon: PixIcon },
  { method: "cash", label: "Dinheiro", hint: "Fora do caixa", icon: BanknoteIcon },
  { method: "cash_drawer", label: "Dinheiro do caixa", hint: "Sai do turno aberto", icon: BanknoteIcon },
];

function PayDialog({ weekStart, row, count, totalCents, onClose, onPaid }: {
  weekStart: string;
  row: PayrollRow | null;
  count: number;
  totalCents: number;
  onClose: () => void;
  onPaid: (message: string) => void;
}) {
  const [method, setMethod] = useState<StaffPaymentMethod>("pix");
  const pay = useMutation({
    mutationFn: async () => {
      if (row) {
        const p = await WorkforceService.pay(row.staffMemberId, weekStart, method);
        return `${row.name} recebeu ${formatMoney(p.totalCents)} por ${METHOD_LABELS[method]}.`;
      }
      const r = await WorkforceService.payAll(weekStart, method);
      return `${r.payments.length} ${r.payments.length === 1 ? "pessoa paga" : "pessoas pagas"}: ${formatMoney(r.totalCents)} por ${METHOD_LABELS[method]}.`;
    },
    onSuccess: onPaid,
  });

  return (
    <Dialog title={row ? `Pagar ${row.name}` : "Pagar todos"} description={row ? undefined : `${count} ${count === 1 ? "pessoa" : "pessoas"} a pagar nesta semana.`} onClose={onClose}>
      <p className="mb-1 text-sm font-semibold text-gray-700">Valor</p>
      <p className="mb-5 font-display text-4xl tabular-nums">{formatMoney(totalCents)}</p>
      {row?.pixKey && method === "pix" && <p className="-mt-3 mb-5 text-sm text-gray-700">Chave Pix: <strong className="select-all">{row.pixKey}</strong></p>}
      <div role="radiogroup" aria-label="Forma de pagamento" className="mb-5 grid gap-2 sm:grid-cols-3">
        {METHODS.map((m) => (
          <button key={m.method} type="button" role="radio" aria-checked={method === m.method} onClick={() => setMethod(m.method)}
            className={cn("flex flex-col items-start gap-1 rounded-xl p-3 text-left ring-1 ring-inset ring-gray-450",
              method === m.method ? "bg-signal-100 ring-2 ring-black-800" : "hover:bg-gray-200")}>
            <m.icon className="size-5" />
            <span className="font-semibold">{m.label}</span>
            <span className="text-xs text-gray-700">{m.hint}</span>
          </button>
        ))}
      </div>
      {pay.error && <Notice tone="error" className="mb-4">{parseApiError(pay.error).firstMessage()}</Notice>}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button loading={pay.isPending} onClick={() => pay.mutate()}>
          {!pay.isPending && <CheckIcon className="size-5" />} Confirmar pagamento
        </Button>
      </div>
    </Dialog>
  );
}

/** FP-31: vale (desconta) ou extra (soma), com valor e motivo; entra no próximo pagamento. */
export function AdjustmentDialog({ initialStaffId, onClose, onSaved, fixedStaff }: {
  initialStaffId: string | null;
  onClose: () => void;
  onSaved: () => void;
  fixedStaff?: { staffMemberId: string; name: string };
}) {
  const staff = useQuery({ queryKey: staffKeys.list, queryFn: () => StaffService.list(), enabled: !fixedStaff });
  const people = (staff.data?.items ?? []).filter((m) => m.status !== "inactive");
  const [chosen, setStaffId] = useState(fixedStaff?.staffMemberId ?? initialStaffId ?? "");
  const staffId = chosen || people[0]?.id || "";
  const [kind, setKind] = useState<"advance" | "extra">("advance");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const save = useMutation({
    mutationFn: () => WorkforceService.createAdjustment({ staffMemberId: staffId, kind, amountCents: parseMoney(amount) ?? 0, reason: reason.trim() || (kind === "advance" ? "Vale" : "Extra") }),
    onSuccess: onSaved,
  });
  const error = save.error ? parseApiError(save.error) : null;
  const fields = error?.fieldErrors() ?? {};
  const cents = parseMoney(amount);

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  return (
    <Dialog title="Lançar vale ou extra" description="Entra no próximo pagamento da pessoa." onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {fixedStaff ? (
          <p className="font-semibold">{fixedStaff.name}</p>
        ) : (
          <SelectField label="Funcionário" value={staffId} onChange={setStaffId}>
            {people.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </SelectField>
        )}
        <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-2">
          {([["advance", "Vale", "Desconta do pagamento"], ["extra", "Extra", "Soma no pagamento"]] as const).map(([k, label, hint]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className={cn("flex flex-col items-start rounded-xl p-3 text-left ring-1 ring-inset ring-gray-450",
                kind === k ? "bg-signal-100 ring-2 ring-black-800" : "hover:bg-gray-200")}>
              <span className="font-semibold">{label}</span>
              <span className="text-xs text-gray-700">{hint}</span>
            </button>
          ))}
        </div>
        <Field label="Valor (R$)" inputMode="decimal" placeholder="50,00" value={amount} onChange={(e) => setAmount(e.target.value)} error={fields.amountCents} autoFocus />
        <Field label="Motivo" placeholder={kind === "advance" ? "Ex.: adiantamento" : "Ex.: ficou até o fechamento"} value={reason}
          onChange={(e) => setReason(e.target.value)} maxLength={160} error={fields.reason} />
        {error && Object.keys(fields).length === 0 && <Notice tone="error">{error.firstMessage()}</Notice>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={save.isPending} disabled={!staffId || !cents || cents <= 0}>Lançar</Button>
        </div>
      </form>
    </Dialog>
  );
}
