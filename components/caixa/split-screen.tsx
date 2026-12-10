"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon, CheckIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { PAYMENT_LABELS, PaymentMethod } from "@/lib/api/types/cash";
import { formatMoney, parseMoney } from "@/lib/money";
import { CashService } from "@/lib/services/CashService";
import { FloorService } from "@/lib/services/FloorService";
import { cn } from "@/lib/utils";

import { itemLabel } from "./cash-screen";
import { cashKeys, MethodPicker, MoneyField, useAcceptedMethods } from "./shared";

type Mode = "equal" | "items" | "free";

/**
 * Partes iguais do que falta receber (CX-12, CX-15): os centavos que sobram vão para a última parte,
 * e a soma das partes é sempre igual ao que falta.
 */
export function equalParts(remainingCents: number, people: number) {
  if (people <= 0) return [];
  const base = Math.floor(remainingCents / people);
  return Array.from({ length: people }, (_, i) => (i === people - 1 ? remainingCents - base * (people - 1) : base));
}

/**
 * Dividir a conta (CX-11 a CX-16). Cada parte é recebida como um pagamento; a comanda só é liberada quando
 * o pago cobre o total (o servidor garante, CX-16). As partes já pagas vêm dos pagamentos da conta.
 */
export function SplitScreen({ tabId }: { tabId: string }) {
  const queryClient = useQueryClient();
  const tab = useQuery({ queryKey: cashKeys.tab(tabId), queryFn: () => FloorService.tab(tabId) });
  const payments = useQuery({ queryKey: cashKeys.payments(tabId), queryFn: () => CashService.paymentsOfTab(tabId) });
  const { methods } = useAcceptedMethods();

  const [mode, setMode] = useState<Mode>("equal");
  const [people, setPeople] = useState(2);
  const [paying, setPaying] = useState<{ key: string; amountCents: number; itemIds?: string[] } | null>(null);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [paidItems, setPaidItems] = useState<string[]>([]);
  const [free, setFree] = useState("");

  const pay = useMutation({
    mutationFn: ({ amountCents, method, receivedCents }: { amountCents: number; method: PaymentMethod; receivedCents: number | null }) =>
      CashService.pay([tabId], [{ method, amountCents, receivedCents: receivedCents && receivedCents > amountCents ? receivedCents : null, externalRef: null }]),
    onSuccess: () => {
      if (paying?.itemIds) setPaidItems((prev) => [...prev, ...paying.itemIds!]);
      setSelectedItems([]);
      setFree("");
      setPaying(null);
      queryClient.invalidateQueries({ queryKey: cashKeys.tab(tabId) });
      queryClient.invalidateQueries({ queryKey: cashKeys.payments(tabId) });
      queryClient.invalidateQueries({ queryKey: cashKeys.openTabs });
      queryClient.invalidateQueries({ queryKey: cashKeys.current });
    },
  });

  const t = tab.data;
  const paid = payments.data?.items ?? [];
  // Pagamentos de uma mesma chamada (troco) contam como uma parte.
  const paidParts = paid.length;
  const closed = t ? t.status === "closed" : false;
  const remaining = t?.remainingCents ?? 0;
  const total = t?.totalCents ?? 0;

  const parts = useMemo(() => equalParts(remaining, Math.max(people - paidParts, 1)), [paidParts, people, remaining]);

  // Por item: cada item vale o seu total mais a parte proporcional de taxa, desconto e taxa extra.
  const factor = t && t.subtotalCents > 0 ? t.totalCents / t.subtotalCents : 1;
  const items = (t?.items ?? []).filter((i) => i.status !== "canceled");
  const itemsValue = Math.min(remaining, Math.round(items.filter((i) => selectedItems.includes(i.id)).reduce((sum, i) => sum + i.totalCents, 0) * factor));

  if (tab.isLoading) return <PageHeader title="Dividir a conta" />;
  if (!t) return <><PageHeader title="Dividir a conta" /><Notice tone="error">{parseApiError(tab.error).firstMessage()}</Notice></>;

  const back = (
    <Link href="/caixa" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
      <ArrowLeftIcon className="size-4" />
      Voltar ao caixa
    </Link>
  );

  return (
    <>
      <PageHeader title="Dividir a conta" actions={back} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 className="font-display text-2xl">Comanda {t.comandaNumber} · {formatMoney(total)}</h2>
            {mode === "equal" && paidParts > 0 && (
              <span className="rounded-full bg-support-green/10 px-3 py-1 text-sm font-semibold text-support-green">
                {Math.min(paidParts, people)} de {people} pagos
              </span>
            )}
          </div>

          {closed ? (
            <Notice tone="success">Conta recebida por completo. A comanda {t.comandaNumber} está livre.</Notice>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold">Como dividir?</p>
                <div className="flex gap-2" role="tablist">
                  {([["equal", "Em partes iguais"], ["items", "Por item"], ["free", "Valor livre"]] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={mode === key}
                      onClick={() => { setMode(key); setPaying(null); }}
                      className={cn("h-11 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-gray-500", mode === key ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200")}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {mode === "equal" && (
                <>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-semibold">Quantas pessoas?</span>
                    <button type="button" aria-label="Menos uma pessoa" disabled={people <= Math.max(2, paidParts + 1)} onClick={() => setPeople((p) => p - 1)} className="flex size-11 items-center justify-center rounded-xl ring-1 ring-inset ring-gray-450 hover:bg-gray-200 disabled:opacity-40">
                      <MinusIcon className="size-4" />
                    </button>
                    <span className="w-6 text-center font-display text-xl" aria-live="polite">{people}</span>
                    <button type="button" aria-label="Mais uma pessoa" disabled={people >= 20} onClick={() => setPeople((p) => p + 1)} className="flex size-11 items-center justify-center rounded-xl ring-1 ring-inset ring-gray-450 hover:bg-gray-200 disabled:opacity-40">
                      <PlusIcon className="size-4" />
                    </button>
                  </div>

                  <ul className="flex flex-col gap-3">
                    {paid.map((p, i) => (
                      <li key={p.id} className="flex items-center gap-4 rounded-2xl bg-tv-ready-bg px-4 py-3 ring-1 ring-inset ring-tv-ready-line">
                        <span className="flex size-10 items-center justify-center rounded-full bg-gray-200 font-bold">{i + 1}</span>
                        <span className="flex-1 font-semibold">Pessoa {i + 1}</span>
                        <span className="font-display text-xl">{formatMoney(p.amountCents)}</span>
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-support-green">Pago · {PAYMENT_LABELS[p.method]}</span>
                      </li>
                    ))}
                    {parts.map((amount, i) => {
                      const index = paidParts + i + 1;
                      const key = `p${index}`;
                      return (
                        <li key={key} className="flex flex-col gap-3 rounded-2xl px-4 py-3 ring-1 ring-inset ring-gray-500">
                          <div className="flex items-center gap-4">
                            <span className="flex size-10 items-center justify-center rounded-full bg-gray-200 font-bold">{index}</span>
                            <span className="flex-1 font-semibold">Pessoa {index}</span>
                            <span className="font-display text-xl">{formatMoney(amount)}</span>
                            <Button variant={i === 0 ? "primary" : "secondary"} onClick={() => setPaying(paying?.key === key ? null : { key, amountCents: amount })}>
                              Receber
                            </Button>
                          </div>
                          {paying?.key === key && <PayPart amountCents={amount} methods={methods} busy={pay.isPending} onPay={(method, received) => pay.mutate({ amountCents: amount, method, receivedCents: received })} />}
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

              {mode === "items" && (
                <>
                  <ul className="flex flex-col divide-y divide-gray-300 rounded-2xl ring-1 ring-inset ring-gray-500">
                    {items.map((item) => {
                      const done = paidItems.includes(item.id);
                      const checked = selectedItems.includes(item.id);
                      return (
                        <li key={item.id}>
                          <label className={cn("flex cursor-pointer items-center gap-3 px-4 py-3", done && "cursor-default opacity-60")}>
                            <input
                              type="checkbox"
                              disabled={done}
                              checked={checked || done}
                              onChange={() => setSelectedItems((prev) => (checked ? prev.filter((id) => id !== item.id) : [...prev, item.id]))}
                              className="size-5 accent-black-800"
                            />
                            <span className="flex-1">{itemLabel(item)}</span>
                            {done && <span className="text-xs font-semibold text-support-green">Pago</span>}
                            <span className="font-semibold">{formatMoney(item.totalCents)}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="text-sm text-gray-700">O valor inclui a parte da taxa de serviço e do desconto de cada item.</p>
                  <Button disabled={itemsValue <= 0} onClick={() => setPaying({ key: "items", amountCents: itemsValue, itemIds: selectedItems })}>
                    Receber {formatMoney(itemsValue)} dos itens marcados
                  </Button>
                  {paying?.key === "items" && <PayPart amountCents={itemsValue} methods={methods} busy={pay.isPending} onPay={(method, received) => pay.mutate({ amountCents: itemsValue, method, receivedCents: received })} />}
                </>
              )}

              {mode === "free" && (
                <>
                  <MoneyField id="free" label="Quanto esta pessoa vai pagar?" value={free} onChange={setFree} autoFocus />
                  {(parseMoney(free) ?? 0) > remaining && <Notice tone="warning">O valor passa do que falta receber ({formatMoney(remaining)}).</Notice>}
                  <PayPart
                    amountCents={parseMoney(free) ?? 0}
                    methods={methods}
                    busy={pay.isPending}
                    disabled={(parseMoney(free) ?? 0) <= 0 || (parseMoney(free) ?? 0) > remaining}
                    onPay={(method, received) => pay.mutate({ amountCents: parseMoney(free)!, method, receivedCents: received })}
                  />
                </>
              )}

              {pay.error && <Notice tone="error">{parseApiError(pay.error).firstMessage()}</Notice>}
              <p className="text-sm text-gray-700">Centavos que sobram vão para a última pessoa. A comanda só é liberada quando todos pagarem.</p>
            </>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="font-display text-lg">Falta receber</h2>
          <p className="font-display text-4xl" aria-live="polite">{formatMoney(remaining)}</p>
          <div className="h-2 overflow-hidden rounded-full bg-gray-300" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={t.paidCents} aria-label="Recebido">
            <div className="h-full rounded-full bg-support-green transition-all" style={{ width: `${total > 0 ? Math.min(100, (t.paidCents / total) * 100) : 0}%` }} />
          </div>
          <p className="text-sm text-gray-700">{formatMoney(t.paidCents)} já recebido</p>
        </Card>
      </div>
    </>
  );
}

/** Forma de pagamento da parte e, no dinheiro, o valor recebido para o troco (CX-13). */
function PayPart({ amountCents, methods, busy, disabled, onPay }: {
  amountCents: number;
  methods: PaymentMethod[];
  busy: boolean;
  disabled?: boolean;
  onPay: (method: PaymentMethod, receivedCents: number | null) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod | null>(methods[0] ?? null);
  const [received, setReceived] = useState("");
  const receivedCents = parseMoney(received);
  const short = method === "cash" && receivedCents !== null && receivedCents < amountCents;

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-gray-200 p-4">
      <MethodPicker methods={methods} value={method} onChange={setMethod} size="md" />
      {method === "cash" && (
        <MoneyField
          id={`received-${amountCents}`}
          label="Valor recebido"
          value={received}
          onChange={setReceived}
          hint={receivedCents !== null && receivedCents > amountCents ? `Troco: ${formatMoney(receivedCents - amountCents)}` : "Vazio = valor exato."}
        />
      )}
      <Button onClick={() => method && onPay(method, method === "cash" ? receivedCents : null)} loading={busy} disabled={disabled || !method || short || amountCents <= 0} className="self-start">
        {!busy && <CheckIcon className="size-4" />}
        Receber {formatMoney(amountCents)}
      </Button>
    </div>
  );
}
