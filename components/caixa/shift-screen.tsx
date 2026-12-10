"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { AlertIcon, ArrowLeftIcon, BanknoteIcon, BoxIcon, LockIcon, MinusIcon, ReceiptIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { CashSession, PAYMENT_LABELS } from "@/lib/api/types/cash";
import { formatMoney, formatTime, moneyInput, parseMoney } from "@/lib/money";
import { CashService } from "@/lib/services/CashService";
import { cn } from "@/lib/utils";

import { cashKeys, MoneyField, useCurrentSession } from "./shared";

/** Diferença com sinal e texto: OK, sobra ou falta (cor nunca sozinha). */
function Difference({ cents }: { cents: number | null }) {
  if (cents === null) return <span className="text-gray-600">—</span>;
  if (cents === 0) return <span className="font-semibold text-support-green">OK</span>;
  return (
    <span className={cn("font-semibold", cents < 0 ? "text-support-orange" : "text-support-blue")}>
      {cents < 0 ? "– " : "+ "}
      {formatMoney(Math.abs(cents))}
      <span className="sr-only">{cents < 0 ? " faltando" : " sobrando"}</span>
    </span>
  );
}

/**
 * Fechamento do caixa (CX-20 a CX-27): indicadores do turno, conferência por forma (sistema × contado),
 * sangria/suprimento, linha do tempo e o fechamento (bloqueado com conta aberta, CX-27).
 */
export function ShiftScreen() {
  const current = useCurrentSession();
  const [closed, setClosed] = useState<CashSession | null>(null);

  const back = (
    <Link href="/caixa" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
      <ArrowLeftIcon className="size-4" />
      Voltar ao caixa
    </Link>
  );

  if (closed) {
    return (
      <>
        <PageHeader title="Caixa fechado" description={`Turno de ${formatTime(closed.openedAt)} às ${formatTime(closed.closedAt!)}.`} actions={back} />
        <ShiftView session={closed} />
      </>
    );
  }

  if (current.isLoading) return <PageHeader title="Fechamento do caixa" />;
  if (!current.data) {
    return (
      <>
        <PageHeader title="Fechamento do caixa" actions={back} />
        {current.error ? <Notice tone="error">{parseApiError(current.error).firstMessage()}</Notice> : <Notice tone="info">O caixa já está fechado. Abra um turno novo na tela do Caixa.</Notice>}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Fechamento do caixa"
        actions={<span className="rounded-full bg-gray-200 px-3 py-1 text-sm font-semibold text-gray-700">Turno de hoje · {formatTime(current.data.openedAt)} até agora</span>}
      />
      <ShiftView session={current.data} onClosed={setClosed} />
    </>
  );
}

function ShiftView({ session, onClosed }: { session: CashSession; onClosed?: (s: CashSession) => void }) {
  const queryClient = useQueryClient();
  const isOpen = session.status === "open";
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [movement, setMovement] = useState(false);

  // Começa com o que o sistema espera; o caixa corrige o que contou.
  useEffect(() => {
    if (isOpen) setCounted((prev) => Object.fromEntries(session.counts.map((c) => [c.method, prev[c.method] ?? moneyInput(c.expectedCents)])));
  }, [isOpen, session.counts]);

  const rows = useMemo(
    () => session.counts.map((c) => {
      const value = isOpen ? parseMoney(counted[c.method] ?? "") : c.countedCents;
      return { ...c, counted: value, difference: value === null ? null : value - c.expectedCents };
    }),
    [counted, isOpen, session.counts],
  );
  const cash = rows.find((r) => r.method === "cash");
  const withDifference = rows.filter((r) => r.difference);

  const close = useMutation({
    mutationFn: () => CashService.close(session.id, rows.map((r) => ({ method: r.method, countedCents: r.counted ?? 0 })), null),
    onSuccess: (data) => {
      queryClient.setQueryData(cashKeys.current, null);
      onClosed?.(data);
    },
  });

  const sold = session.totalReceivedCents;
  const withdrawals = session.movements.filter((m) => m.type === "withdrawal");
  const difference = isOpen ? cash?.difference ?? null : session.differenceCents;

  const kpis = [
    { label: "Troco inicial", value: formatMoney(session.openingAmountCents), note: `Aberto às ${formatTime(session.openedAt)}${session.openedByName ? ` por ${session.openedByName}` : ""}`, icon: BanknoteIcon },
    { label: "Vendido no turno", value: formatMoney(sold), note: `${session.closedTabs} ${session.closedTabs === 1 ? "comanda fechada" : "comandas fechadas"}`, icon: ReceiptIcon },
    {
      label: "Sangrias",
      value: formatMoney(session.withdrawalsCents),
      note: [`${withdrawals.length} ${withdrawals.length === 1 ? "retirada" : "retiradas"} para o cofre`, session.depositsCents > 0 && `suprimento ${formatMoney(session.depositsCents)}`, session.expensesCents > 0 && `despesas ${formatMoney(session.expensesCents)}`].filter(Boolean).join(" · "),
      icon: BoxIcon,
    },
    { label: "Diferença", value: difference === null ? "—" : `${difference < 0 ? "– " : difference > 0 ? "+ " : ""}${formatMoney(Math.abs(difference))}`, note: "No dinheiro", icon: AlertIcon, warn: !!difference },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="flex flex-col gap-2">
            <div className="flex items-start justify-between">
              <span className="text-sm text-gray-700">{k.label}</span>
              <span className="flex size-10 items-center justify-center rounded-xl bg-signal-100 text-black-800"><k.icon className="size-5" /></span>
            </div>
            <span className="font-display text-3xl">{k.value}</span>
            <span className={cn("text-sm", k.warn ? "text-support-orange" : "text-gray-700")}>{k.note}</span>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-xl">Conferência do fechamento</h2>
            <p className="text-sm text-gray-700">Conte o dinheiro da gaveta e confira as maquininhas. O sistema compara com o que foi vendido.</p>
          </div>
          <div className="overflow-x-auto"><table className="w-full text-left min-w-[36rem]">
            <thead className="text-xs font-semibold text-gray-700">
              <tr className="border-b border-gray-300">
                <th className="px-3 py-2">Forma</th>
                <th className="px-3 py-2 text-right">Sistema</th>
                <th className="px-3 py-2 text-right">Contado</th>
                <th className="px-3 py-2 text-right">Diferença</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.method} className="border-b border-gray-300">
                  <td className="px-3 py-3 font-semibold">{PAYMENT_LABELS[r.method]}</td>
                  <td className="px-3 py-3 text-right">{formatMoney(r.expectedCents)}</td>
                  <td className="px-3 py-3 text-right">
                    {isOpen ? (
                      <input
                        inputMode="decimal"
                        aria-label={`Contado em ${PAYMENT_LABELS[r.method]}`}
                        value={counted[r.method] ?? ""}
                        onChange={(e) => setCounted((prev) => ({ ...prev, [r.method]: e.target.value.replace(/[^\d,.]/g, "") }))}
                        className="h-11 w-36 rounded-xl border border-gray-450 px-3 text-right font-semibold focus:border-black-800 focus:outline-none focus:ring-2 focus:ring-signal-500/30"
                      />
                    ) : (
                      formatMoney(r.counted ?? 0)
                    )}
                  </td>
                  <td className="px-3 py-3 text-right"><Difference cents={r.difference} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>

          {withDifference.length > 0 && (
            <div role="status" className="flex items-center gap-3 rounded-xl bg-support-ambar-bg px-4 py-3 text-sm font-semibold text-support-ambar">
              <AlertIcon className="size-5 shrink-0" />
              {withDifference.map((r) => `${r.difference! < 0 ? "Faltaram" : "Sobraram"} ${formatMoney(Math.abs(r.difference!))} no ${PAYMENT_LABELS[r.method].toLowerCase()}`).join("; ")}.
              {isOpen && " Pode fechar mesmo assim: a diferença fica registrada."}
            </div>
          )}

          {close.error && <Notice tone="error">{parseApiError(close.error).firstMessage()}</Notice>}

          {isOpen && (
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="secondary" size="lg" onClick={() => setMovement(!movement)}>
                <MinusIcon className="size-4" />
                Fazer sangria ou suprimento
              </Button>
              <Button size="lg" onClick={() => close.mutate()} loading={close.isPending} disabled={rows.some((r) => r.counted === null)}>
                {!close.isPending && <LockIcon className="size-5" />}
                Fechar caixa do turno
              </Button>
            </div>
          )}
          {movement && isOpen && <MovementForm sessionId={session.id} onDone={() => setMovement(false)} />}
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="font-display text-lg">Linha do tempo do turno</h2>
          <ol className="flex flex-col divide-y divide-gray-300">
            <li className="flex gap-4 py-3">
              <span className="w-12 text-sm text-gray-700">{formatTime(session.openedAt)}</span>
              <div>
                <p className="font-semibold">Caixa aberto{session.openedByName ? ` por ${session.openedByName}` : ""}</p>
                <p className="text-sm text-gray-700">Troco inicial {formatMoney(session.openingAmountCents)}</p>
              </div>
            </li>
            {session.movements.map((m) => (
              <li key={m.id} className="flex gap-4 py-3">
                <span className="w-12 text-sm text-gray-700">{formatTime(m.createdAt)}</span>
                <div>
                  <p className="font-semibold">{m.type === "withdrawal" ? "Sangria" : m.type === "deposit" ? "Suprimento" : "Despesa paga com o caixa"}</p>
                  <p className="text-sm text-gray-700">
                    {formatMoney(m.amountCents)} · {m.reason}
                    {m.staffName && ` · ${m.staffName}`}
                  </p>
                </div>
              </li>
            ))}
            {session.closedAt && (
              <li className="flex gap-4 py-3">
                <span className="w-12 text-sm text-gray-700">{formatTime(session.closedAt)}</span>
                <div>
                  <p className="font-semibold">Caixa fechado{session.closedByName ? ` por ${session.closedByName}` : ""}</p>
                  <p className="text-sm text-gray-700">{session.closedTabs} comandas fechadas</p>
                </div>
              </li>
            )}
          </ol>
        </Card>
      </div>
    </div>
  );
}

/** CX-22: sangria (retirada para o cofre) e suprimento (dinheiro que entra na gaveta), com observação. */
function MovementForm({ sessionId, onDone }: { sessionId: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<"withdrawal" | "deposit">("withdrawal");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const save = useMutation({
    mutationFn: () => CashService.movement(sessionId, type, parseMoney(amount) ?? 0, reason.trim()),
    onSuccess: (data) => {
      queryClient.setQueryData(cashKeys.current, data);
      onDone();
    },
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="flex flex-col gap-4 rounded-2xl bg-gray-200 p-4">
      <div className="flex gap-2" role="radiogroup" aria-label="Tipo">
        {([["withdrawal", "Sangria (para o cofre)"], ["deposit", "Suprimento (entra na gaveta)"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="radio" aria-checked={type === key} onClick={() => setType(key)} className={cn("h-11 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-gray-500", type === key ? "bg-black-800 text-white ring-black-800" : "bg-white")}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyField id="movement-amount" label="Valor" value={amount} onChange={setAmount} autoFocus />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="movement-reason" className="text-sm font-semibold">Observação</label>
          <input id="movement-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} required placeholder={type === "withdrawal" ? "Levado ao cofre" : "Troco extra"} className="h-12 rounded-xl border border-gray-450 bg-white px-4 focus:border-black-800 focus:outline-none" />
        </div>
      </div>
      {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
      <Button type="submit" loading={save.isPending} disabled={(parseMoney(amount) ?? 0) <= 0 || !reason.trim()} className="self-start">
        Registrar {type === "withdrawal" ? "sangria" : "suprimento"}
      </Button>
    </form>
  );
}
