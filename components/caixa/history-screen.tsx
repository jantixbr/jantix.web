"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { SearchIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { PAYMENT_LABELS } from "@/lib/api/types/cash";
import { TabHistory } from "@/lib/api/types/floor";
import { Permissions } from "@/lib/api/types/session";
import { addDays, businessToday, formatMoney, formatTime, formatWhen } from "@/lib/money";
import { CashService } from "@/lib/services/CashService";
import { FloorService } from "@/lib/services/FloorService";
import { cn } from "@/lib/utils";

import { itemLabel } from "./cash-screen";

type Period = "today" | "yesterday" | "week" | "pick";

function range(period: Period, picked: string): [string, string] {
  const today = businessToday();
  switch (period) {
    case "today": return [today, today];
    case "yesterday": return [addDays(today, -1), addDays(today, -1)];
    case "week": return [addDays(today, -6), today];
    default: return [picked, picked];
  }
}

/** Observações da linha (CX-32): "Dividida em 3", "1 item cancelado", "Comanda perdida", "Com desconto". */
function remarks(t: TabHistory) {
  const list: string[] = [];
  if (t.payments > 1) list.push(`Dividida em ${t.payments}`);
  if (t.canceledItems > 0) list.push(`${t.canceledItems} ${t.canceledItems === 1 ? "item cancelado" : "itens cancelados"}`);
  if (t.discountCents > 0) list.push("Com desconto");
  if (t.comandaLost) list.push("Comanda perdida");
  return list;
}

const PERIODS: [Period, string][] = [["today", "Hoje"], ["yesterday", "Ontem"], ["week", "7 dias"], ["pick", "Escolher data"]];

/** Histórico de comandas (CX-30 a CX-34): abertas e fechadas, busca, período e o detalhe só de leitura. */
export function HistoryScreen() {
  const [status, setStatus] = useState<"closed" | "open">("closed");
  const [period, setPeriod] = useState<Period>("today");
  const [picked, setPicked] = useState(businessToday());
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [from, to] = range(period, picked);

  const list = useQuery({ queryKey: ["history", status, from, to, q], queryFn: () => FloorService.history(from, to, status, q.trim()) });
  // Contagem das abertas no botão (CX-30), sem depender do período.
  const open = useQuery({ queryKey: ["floor", "tabs", "open"], queryFn: () => FloorService.openTabs() });

  const items = list.data?.items ?? [];
  const periodLabel = PERIODS.find(([key]) => key === period)![1].toLowerCase();

  return (
    <>
      <PageHeader
        title="Comandas"
        actions={
          <div className="flex gap-2" role="tablist">
            {([["open", `Abertas · ${open.data?.items.length ?? "…"}`], ["closed", "Fechadas"]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={status === key}
                onClick={() => { setStatus(key); setSelected(null); }}
                className={cn("h-11 rounded-full px-5 font-semibold ring-1 ring-inset ring-gray-500", status === key ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200")}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="flex h-11 w-full items-center sm:w-80 gap-2 rounded-xl border border-gray-450 bg-white px-3 focus-within:border-black-800">
          <SearchIcon className="size-4 text-gray-700" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Número da comanda ou cliente" aria-label="Buscar por número da comanda ou cliente" className="w-full bg-transparent focus:outline-none" />
        </div>
        {PERIODS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={period === key}
            onClick={() => setPeriod(key)}
            className={cn("h-11 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-gray-500", period === key ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200")}
          >
            {label}
          </button>
        ))}
        {period === "pick" && (
          <input type="date" value={picked} max={businessToday()} onChange={(e) => e.target.value && setPicked(e.target.value)} aria-label="Data" className="h-11 rounded-xl border border-gray-450 bg-white px-3" />
        )}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <h2 className="mb-3 font-display text-lg">
            Comandas {status === "closed" ? "fechadas" : "abertas"} · {items.length} {period === "pick" ? "no dia" : periodLabel}
          </h2>
          {list.error && <Notice tone="error">{parseApiError(list.error).firstMessage()}</Notice>}
          <div className="overflow-x-auto"><table className="w-full text-left min-w-[36rem]">
            <thead className="text-xs font-semibold text-gray-700">
              <tr className="border-b border-gray-300">
                <th className="px-3 py-2">Comanda</th>
                <th className="px-3 py-2">{status === "closed" ? "Fechada" : "Aberta"}</th>
                <th className="px-3 py-2">Garçom</th>
                <th className="px-3 py-2">Pagamento</th>
                <th className="px-3 py-2">Observação</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2"><span className="sr-only">Detalhe</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((t) => (
                <tr key={t.id} className={cn("border-b border-gray-300", selected === t.id && "bg-signal-100")}>
                  <td className="px-3 py-3 font-display text-xl">{t.comandaNumber}</td>
                  <td className="px-3 py-3 text-gray-700">{formatWhen(t.closedAt ?? t.openedAt)}</td>
                  <td className="px-3 py-3">{t.openedByName ?? "—"}</td>
                  <td className="px-3 py-3">{t.paymentMethods.map((m) => PAYMENT_LABELS[m]).join(" + ") || "—"}</td>
                  <td className="px-3 py-3">
                    <span className="flex flex-wrap gap-1">
                      {remarks(t).map((r) => (
                        <span key={r} className="rounded-full bg-support-ambar-bg px-2 py-0.5 text-xs font-semibold text-support-ambar">{r}</span>
                      ))}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right font-semibold">{formatMoney(t.totalCents)}</td>
                  <td className="px-3 py-3 text-right">
                    <button type="button" onClick={() => setSelected(t.id)} className="font-semibold underline" aria-label={`Ver comanda ${t.comandaNumber}`}>
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
              {list.data && items.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-700">Nenhuma comanda neste período.</td></tr>
              )}
            </tbody>
          </table></div>
        </Card>

        {selected ? <Detail key={selected} tabId={selected} /> : <Card><p className="text-sm text-gray-700">Escolha uma comanda para ver o detalhe.</p></Card>}
      </div>
    </>
  );
}

/** CX-33 e CX-34: detalhe somente leitura; só o Admin reabre, com motivo (fica registrado). */
function Detail({ tabId }: { tabId: string }) {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const tab = useQuery({ queryKey: ["floor", "tab", tabId], queryFn: () => FloorService.tab(tabId) });
  const payments = useQuery({ queryKey: ["cash", "payments", tabId], queryFn: () => CashService.paymentsOfTab(tabId) });
  const [showAuthors, setShowAuthors] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState("");

  const reopen = useMutation({
    mutationFn: () => FloorService.reopen(tabId, reason.trim()),
    onSuccess: () => {
      setReopening(false);
      queryClient.invalidateQueries({ queryKey: ["history"] });
      queryClient.invalidateQueries({ queryKey: ["floor"] });
    },
  });

  if (!tab.data) {
    return <Card>{tab.error ? <Notice tone="error">{parseApiError(tab.error).firstMessage()}</Notice> : <p className="text-sm text-gray-700" role="status">Carregando…</p>}</Card>;
  }

  const t = tab.data;
  const methods = [...new Set(payments.data?.items.map((p) => PAYMENT_LABELS[p.method]) ?? [])].join(" + ");
  const statusLabel = t.status === "closed" ? "Paga" : t.status === "canceled" ? "Cancelada" : t.status === "closing_requested" ? "Quer a conta" : "Aberta";

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl">Comanda {t.comandaNumber}</h2>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", t.status === "closed" ? "bg-support-green/10 text-support-green" : "bg-gray-200 text-gray-700")}>{statusLabel}</span>
      </div>
      <p className="text-sm text-gray-700">
        {[t.tableNumber && `Mesa ${t.tableNumber}`, `aberta ${formatTime(t.openedAt)}`, t.closedAt && `fechada ${formatTime(t.closedAt)}`, t.openedByName].filter(Boolean).join(" · ")}
      </p>
      <ul className="flex flex-col gap-2 border-t border-gray-300 pt-3">
        {t.items.map((item) => (
          <li key={item.id} className={cn("flex flex-col", item.status === "canceled" && "text-gray-600 line-through")}>
            <span className="flex justify-between gap-3">
              <span>{itemLabel(item)}</span>
              <span>{formatMoney(item.totalCents)}</span>
            </span>
            {showAuthors && (
              <span className="text-xs text-gray-700 no-underline">
                Lançado por {item.createdByName ?? "—"} às {formatTime(item.createdAt)}
                {item.status === "canceled" && item.cancelReason && ` · cancelado: ${item.cancelReason}`}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="flex items-end justify-between border-t border-gray-300 pt-3">
        <span className="font-semibold">Total{methods && ` · ${methods}`}</span>
        <span className="font-display text-2xl">{formatMoney(t.totalCents)}</span>
      </div>
      {payments.data && payments.data.items.length > 1 && (
        <ul className="text-sm text-gray-700">
          {payments.data.items.map((p) => (
            <li key={p.id}>{formatTime(p.createdAt)} · {PAYMENT_LABELS[p.method]} {formatMoney(p.amountCents)}{p.receivedByName && ` · ${p.receivedByName}`}</li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setShowAuthors(!showAuthors)} className="self-start text-sm font-semibold underline">
        {showAuthors ? "Esconder quem lançou" : "Ver quem lançou cada item"}
      </button>

      {t.status === "closed" && can(Permissions.TabsReopen) && (
        reopening ? (
          <form onSubmit={(e) => { e.preventDefault(); reopen.mutate(); }} className="flex flex-col gap-2 rounded-xl bg-gray-200 p-3">
            <label htmlFor="reopen-reason" className="text-sm font-semibold">Por que reabrir?</label>
            <input id="reopen-reason" value={reason} onChange={(e) => setReason(e.target.value)} required maxLength={200} className="h-11 rounded-xl border border-gray-450 bg-white px-3" />
            <p className="text-xs text-gray-700">Os pagamentos já feitos continuam valendo. A reabertura fica registrada.</p>
            {reopen.error && <Notice tone="error">{parseApiError(reopen.error).firstMessage()}</Notice>}
            <div className="flex gap-2">
              <Button type="submit" loading={reopen.isPending} disabled={!reason.trim()}>Reabrir comanda</Button>
              <Button variant="ghost" onClick={() => setReopening(false)}>Voltar</Button>
            </div>
          </form>
        ) : (
          <Button variant="secondary" onClick={() => setReopening(true)} className="self-start">Reabrir comanda</Button>
        )
      )}
    </Card>
  );
}
