"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { CheckIcon, LockIcon, SearchIcon, XIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { PaymentMethod } from "@/lib/api/types/cash";
import { Tab } from "@/lib/api/types/floor";
import { Permissions } from "@/lib/api/types/session";
import { elapsed, formatMoney, formatTime, moneyInput, parseMoney } from "@/lib/money";
import { pollInterval, useOperationHub } from "@/lib/realtime/useOperationHub";
import { CashService } from "@/lib/services/CashService";
import { FloorService } from "@/lib/services/FloorService";
import { useNow } from "@/lib/time";
import { cn } from "@/lib/utils";

import { CancelItemDialog, useCanCancelItems } from "./cancel-item-dialog";
import { cashKeys, MethodPicker, MoneyField, Toggle, useAcceptedMethods, useCurrentSession } from "./shared";

/** "2 × Espetinho de carne", "Prato no quilo (0,540 kg)". */
export function itemLabel(item: Tab["items"][number]) {
  if (item.saleType === "weight" && item.netWeightGrams !== null) {
    return `${item.productName} (${(item.netWeightGrams / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 3 })} kg)`;
  }
  return `${item.quantity.toLocaleString("pt-BR")} × ${item.productName}`;
}

/**
 * Caixa (CX-01 a CX-10, CX-17, CX-18): comandas abertas à esquerda ("Quer a conta" no topo), extrato da escolhida,
 * taxa de serviço, desconto, comanda perdida e o recebimento com troco.
 */
export function CashScreen() {
  const session = useCurrentSession();

  if (session.isLoading) {
    return <PageHeader title="Caixa" />;
  }

  if (session.error) {
    return (
      <>
        <PageHeader title="Caixa" />
        <Notice tone="error">{parseApiError(session.error).firstMessage()}</Notice>
      </>
    );
  }

  return session.data ? <OpenCash /> : <OpenShift />;
}

/** CX-20: abertura do caixa com o troco inicial. */
function OpenShift() {
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState("200,00");
  const open = useMutation({
    mutationFn: () => CashService.open(parseMoney(opening) ?? 0),
    onSuccess: (data) => queryClient.setQueryData(cashKeys.current, data),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    open.mutate();
  }

  return (
    <>
      <PageHeader title="Caixa" description="O caixa está fechado. Abra o turno para receber as comandas." />
      <Card className="max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <h2 className="font-display text-2xl">Abrir o caixa</h2>
          <MoneyField id="opening" label="Troco inicial na gaveta" value={opening} onChange={setOpening} autoFocus hint="O dinheiro que já está na gaveta para dar troco." />
          {open.error && <Notice tone="error">{parseApiError(open.error).firstMessage()}</Notice>}
          <Button type="submit" size="lg" loading={open.isPending}>Abrir caixa</Button>
        </form>
      </Card>
    </>
  );
}

function OpenCash() {
  const queryClient = useQueryClient();
  const session = useCurrentSession().data!;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // Fica visível depois que a comanda sai da lista (o troco não pode sumir da tela).
  const [receipt, setReceipt] = useState<string | null>(null);

  const live = useOperationHub(true, (message) => {
    if (message.kind === "comandas" || message.kind === "tab") {
      queryClient.invalidateQueries({ queryKey: cashKeys.openTabs });
      if (message.tabId) queryClient.invalidateQueries({ queryKey: cashKeys.tab(message.tabId) });
    }
  });

  const tabs = useQuery({ queryKey: cashKeys.openTabs, queryFn: () => FloorService.openTabs(), refetchInterval: pollInterval(live) });

  // "Quer a conta" no topo (CX-02), depois pelo número.
  const ordered = useMemo(() => {
    const list = [...(tabs.data?.items ?? [])].sort((a, b) =>
      a.status === b.status ? a.comandaNumber - b.comandaNumber : a.status === "closing_requested" ? -1 : 1,
    );
    const term = search.trim();
    return term ? list.filter((t) => String(t.comandaNumber).startsWith(term)) : list;
  }, [search, tabs.data]);

  useEffect(() => {
    if (!selectedId && ordered.length > 0) setSelectedId(ordered[0].id);
    if (selectedId && tabs.data && !tabs.data.items.some((t) => t.id === selectedId)) setSelectedId(ordered[0]?.id ?? null);
  }, [ordered, selectedId, tabs.data]);

  // No celular e no tablet em pé o extrato fica abaixo da lista: rola até ele ao escolher a comanda.
  function choose(id: string) {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => document.getElementById("jx-tab-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  return (
    <>
      <PageHeader
        title="Caixa"
        actions={
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-support-green/10 px-3 py-1 text-sm font-semibold text-support-green">
              Caixa aberto{session.openedByName ? ` · ${session.openedByName}` : ""}
            </span>
            <Link href="/caixa/turno" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
              <LockIcon className="size-4" />
              Fechar caixa
            </Link>
          </div>
        }
      />

      {receipt && (
        <div className="mb-6 flex items-start justify-between gap-4 rounded-2xl bg-support-green/10 px-4 py-4 sm:items-center sm:px-5 font-semibold text-support-green" role="status">
          <span className="flex items-center gap-2"><CheckIcon className="size-5" />{receipt}</span>
          <button type="button" onClick={() => setReceipt(null)} className="text-sm underline">Fechar</button>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="flex flex-col gap-4">
          <h2 className="font-display text-lg">Comandas abertas</h2>
          <div className="flex h-11 items-center gap-2 rounded-xl border border-gray-450 bg-white px-3 focus-within:border-black-800">
            <SearchIcon className="size-4 text-gray-700" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="Buscar número"
              aria-label="Buscar número da comanda"
              className="w-full bg-transparent focus:outline-none"
            />
          </div>
          {tabs.error && <Notice tone="error">{parseApiError(tabs.error).firstMessage()}</Notice>}
          <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto lg:max-h-none lg:overflow-visible">
            {ordered.map((tab) => {
              const active = tab.id === selectedId;
              const wants = tab.status === "closing_requested";
              return (
                <li key={tab.id}>
                  <button
                    type="button"
                    onClick={() => choose(tab.id)}
                    aria-pressed={active}
                    className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-gray-200", active && "bg-signal-100 ring-2 ring-black-800 hover:bg-signal-100")}
                  >
                    <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg font-display text-xl", wants ? "bg-signal-500 text-white" : "bg-gray-200")}>
                      {tab.comandaNumber}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">Comanda {tab.comandaNumber}</span>
                      {wants && <span className="block text-xs font-semibold text-signal-700">Quer a conta</span>}
                    </span>
                    <span className="font-semibold">{formatMoney(tab.remainingCents)}</span>
                  </button>
                </li>
              );
            })}
            {tabs.data && ordered.length === 0 && <li className="py-6 text-center text-sm text-gray-700">Nenhuma comanda aberta.</li>}
          </ul>
        </Card>

        <div id="jx-tab-panel" className="scroll-mt-20 lg:scroll-mt-8">
          {selectedId ? <TabPanel key={selectedId} tabId={selectedId} onPaid={setReceipt} /> : <Card><p className="text-gray-700">Escolha uma comanda para receber.</p></Card>}
        </div>
      </div>
    </>
  );
}

function TabPanel({ tabId, onPaid }: { tabId: string; onPaid: (message: string) => void }) {
  const queryClient = useQueryClient();
  const now = useNow(30_000);
  const { can } = useSession();
  const { methods, settings } = useAcceptedMethods();
  const tab = useQuery({ queryKey: cashKeys.tab(tabId), queryFn: () => FloorService.tab(tabId) });
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [received, setReceived] = useState("");
  const [panel, setPanel] = useState<"none" | "discount" | "lost">("none");
  const [canceling, setCanceling] = useState<Tab["items"][number] | null>(null);
  const canCancel = useCanCancelItems();

  useEffect(() => {
    if (!method && methods.length > 0) setMethod(methods[0]);
  }, [method, methods]);

  const refresh = (data: Tab) => {
    queryClient.setQueryData(cashKeys.tab(tabId), data);
    queryClient.invalidateQueries({ queryKey: cashKeys.openTabs });
  };

  const fee = useMutation({ mutationFn: (enabled: boolean) => FloorService.setServiceFee(tabId, enabled), onSuccess: refresh });

  const pay = useMutation({
    mutationFn: () => {
      const amount = tab.data!.remainingCents;
      const receivedCents = method === "cash" ? parseMoney(received) : null;
      return CashService.pay([tabId], [{ method: method!, amountCents: amount, receivedCents: receivedCents && receivedCents > amount ? receivedCents : null, externalRef: null }]);
    },
    onSuccess: (result) => {
      const number = tab.data!.comandaNumber;
      onPaid(`Comanda ${number} recebida (${formatMoney(result.amountCents)})${result.changeCents > 0 ? `. Troco: ${formatMoney(result.changeCents)}` : ""}. A comanda ${number} está livre.`);
      setReceived("");
      queryClient.invalidateQueries({ queryKey: cashKeys.openTabs });
      queryClient.invalidateQueries({ queryKey: cashKeys.current });
    },
  });

  if (tab.isLoading) return <Card><p className="text-gray-700" role="status">Carregando…</p></Card>;
  if (!tab.data) return <Card><Notice tone="error">{parseApiError(tab.error).firstMessage()}</Notice></Card>;

  const t = tab.data;
  const items = t.items.filter((i) => i.status !== "canceled");
  const feePercent = settings.data?.serviceFeePercent ?? 0;
  const receivedCents = parseMoney(received);
  const change = method === "cash" && receivedCents !== null ? receivedCents - t.remainingCents : null;
  const cashShort = method === "cash" && receivedCents !== null && receivedCents < t.remainingCents;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-3xl">Comanda {t.comandaNumber}</h2>
          <div className="flex gap-2 text-sm font-semibold">
            {t.tableNumber && <span className="rounded-full bg-gray-200 px-3 py-1">Mesa {t.tableNumber}</span>}
            <span className="rounded-full bg-gray-200 px-3 py-1">Aberta há {elapsed(t.openedAt, now)}</span>
          </div>
        </div>

        <div className="overflow-x-auto"><table className="w-full text-left">
          <thead className="text-xs font-semibold text-gray-700">
            <tr className="border-b border-gray-300">
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2">Hora</th>
              <th className="px-3 py-2 text-right">Valor</th>
              {canCancel && <th className="w-12 px-1 py-2"><span className="sr-only">Cancelar</span></th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-gray-300">
                <td className="px-3 py-3">{itemLabel(item)}</td>
                <td className="px-3 py-3 text-gray-700">{formatTime(item.createdAt)}</td>
                <td className="px-3 py-3 text-right">{formatMoney(item.totalCents)}</td>
                {canCancel && (
                  <td className="px-1 py-1 text-right">
                    <button type="button" onClick={() => setCanceling(item)} aria-label={`Cancelar ${itemLabel(item)}`} title="Cancelar item"
                      className="inline-flex size-10 items-center justify-center rounded-lg text-gray-700 hover:bg-support-red/10 hover:text-support-tomato">
                      <XIcon className="size-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={canCancel ? 4 : 3} className="px-3 py-4 text-center text-gray-700">Nenhum item lançado.</td></tr>
            )}
          </tbody>
        </table></div>

        <dl className="mt-4 flex flex-col gap-3">
          <div className="flex justify-between text-gray-700"><dt>Subtotal</dt><dd>{formatMoney(t.subtotalCents)}</dd></div>
          {feePercent > 0 && (
            <div className="flex items-center justify-between text-gray-700">
              <dt className="flex items-center gap-3">
                <Toggle checked={t.serviceFeeEnabled} onChange={(v) => fee.mutate(v)} disabled={fee.isPending} label={`Taxa de serviço (${feePercent}%)`} />
                Taxa de serviço ({feePercent.toLocaleString("pt-BR")}%)
              </dt>
              <dd>{formatMoney(t.serviceFeeCents)}</dd>
            </div>
          )}
          {t.discountCents > 0 && <div className="flex justify-between text-support-green"><dt>Desconto</dt><dd>– {formatMoney(t.discountCents)}</dd></div>}
          {t.extraFeeCents > 0 && <div className="flex justify-between text-support-ambar"><dt>Comanda perdida</dt><dd>{formatMoney(t.extraFeeCents)}</dd></div>}
          {t.paidCents > 0 && <div className="flex justify-between text-gray-700"><dt>Já pago</dt><dd>– {formatMoney(t.paidCents)}</dd></div>}
          <div className="flex items-end justify-between border-t border-gray-300 pt-3">
            <dt className="text-lg font-bold">{t.paidCents > 0 ? "Falta receber" : "Total"}</dt>
            <dd className="font-display text-4xl">{formatMoney(t.remainingCents)}</dd>
          </div>
        </dl>
        {fee.error && <Notice tone="error" className="mt-3">{parseApiError(fee.error).firstMessage()}</Notice>}

        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <button type="button" onClick={() => setPanel(panel === "discount" ? "none" : "discount")} className="rounded-lg px-3 py-2 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
            Dar desconto
          </button>
          {!t.comandaLost && (
            <button type="button" onClick={() => setPanel(panel === "lost" ? "none" : "lost")} className="rounded-lg px-3 py-2 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
              Comanda perdida
            </button>
          )}
        </div>
        {panel === "discount" && <DiscountForm tab={t} needsPin={!can(Permissions.Discount)} onDone={(data) => { refresh(data); setPanel("none"); }} />}
        {canceling && (
          <CancelItemDialog
            itemId={canceling.id}
            description={`Comanda ${t.comandaNumber} · ${itemLabel(canceling)} · ${formatMoney(canceling.totalCents)}`}
            onClose={() => setCanceling(null)}
            onDone={(data) => { refresh(data); setCanceling(null); }}
          />
        )}
        {panel === "lost" && <LostComanda tab={t} fee={settings.data?.lostComandaFeeCents ?? 0} onDone={(data) => { refresh(data); setPanel("none"); }} onCancel={() => setPanel("none")} />}
      </Card>

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 className="font-display text-xl">Como o cliente vai pagar?</h2>
          <Link href={`/caixa/dividir/${t.id}`} className="font-semibold underline">Dividir a conta</Link>
        </div>

        {(
          <>
            <MethodPicker methods={methods} value={method} onChange={setMethod} />
            {method === "cash" && (
              <div className="grid items-end gap-4 sm:grid-cols-2">
                <MoneyField id="received" label="Valor recebido" value={received} onChange={setReceived} hint="Deixe vazio se o cliente deu o valor exato." />
                <div aria-live="polite" className="flex h-12 items-center justify-between rounded-xl bg-gray-200 px-4 font-semibold">
                  <span>Troco</span>
                  <span>{change !== null && change > 0 ? formatMoney(change) : formatMoney(0)}</span>
                </div>
              </div>
            )}
            {cashShort && <Notice tone="warning">O valor recebido é menor que o total. Para receber uma parte, use &quot;Dividir a conta&quot;.</Notice>}
            {pay.error && <Notice tone="error">{parseApiError(pay.error).firstMessage()}</Notice>}
            <Button size="lg" onClick={() => pay.mutate()} loading={pay.isPending} disabled={!method || t.remainingCents <= 0 || cashShort}>
              {!pay.isPending && <CheckIcon className="size-5" />}
              Receber {formatMoney(t.remainingCents)} e liberar comanda {t.comandaNumber}
            </Button>
            <p className="text-center text-xs text-gray-700">A comanda volta a ficar livre e o histórico fica salvo em Comandas › Fechadas.</p>
          </>
        )}
      </Card>
    </div>
  );
}

/** CX-17: desconto com valor e motivo; sem a permissão, o PIN do Admin. Fica na auditoria. */
function DiscountForm({ tab, needsPin, onDone }: { tab: Tab; needsPin: boolean; onDone: (tab: Tab) => void }) {
  const [amount, setAmount] = useState(tab.discountCents ? moneyInput(tab.discountCents) : "");
  const [reason, setReason] = useState("");
  const [pin, setPin] = useState("");
  const apply = useMutation({
    mutationFn: () => FloorService.discount(tab.id, parseMoney(amount) ?? 0, reason.trim(), needsPin ? pin : null),
    onSuccess: onDone,
  });
  const error = apply.error ? parseApiError(apply.error) : null;
  const fields = error?.fieldErrors() ?? {};

  return (
    <form onSubmit={(e) => { e.preventDefault(); apply.mutate(); }} className="mt-4 grid gap-4 rounded-2xl bg-gray-200 p-4 sm:grid-cols-3">
      <MoneyField id="discount" label="Desconto" value={amount} onChange={setAmount} autoFocus />
      <Field label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} required error={fields.reason} />
      {needsPin && <Field label="PIN do Admin" type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} error={fields.approverPin} />}
      {error && Object.keys(fields).length === 0 && <Notice tone="error" className="sm:col-span-3">{error.firstMessage()}</Notice>}
      <Button type="submit" loading={apply.isPending} className="sm:col-span-3 sm:justify-self-start">Aplicar desconto</Button>
    </form>
  );
}

/** CX-18: cobra a taxa de comanda perdida (EQ-20); ao fechar, o número fica bloqueado até a comanda aparecer. */
function LostComanda({ tab, fee, onDone, onCancel }: { tab: Tab; fee: number; onDone: (tab: Tab) => void; onCancel: () => void }) {
  const mark = useMutation({ mutationFn: () => FloorService.lostComanda(tab.id), onSuccess: onDone });
  return (
    <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-support-ambar-bg p-4">
      <p className="text-sm font-semibold text-support-ambar">
        O cliente perdeu a comanda {tab.comandaNumber}? Será cobrada a taxa de {formatMoney(fee)} e, ao fechar, o número fica bloqueado até a comanda aparecer.
      </p>
      {mark.error && <Notice tone="error">{parseApiError(mark.error).firstMessage()}</Notice>}
      <div className="flex gap-2">
        <Button onClick={() => mark.mutate()} loading={mark.isPending}>Cobrar a taxa</Button>
        <Button variant="ghost" onClick={onCancel}>Voltar</Button>
      </div>
    </div>
  );
}
