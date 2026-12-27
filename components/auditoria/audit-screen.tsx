"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { SelectField } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { AUDIT_LABELS, AuditAction, AuditEntry } from "@/lib/api/types/audit";
import { PAYMENT_LABELS, PaymentMethod } from "@/lib/api/types/cash";
import { formatMoney, formatWhen } from "@/lib/money";
import { AuditService } from "@/lib/services/AuditService";
import { cn } from "@/lib/utils";

type Period = "today" | "7" | "30" | "90";

const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Hoje" },
  { key: "7", label: "7 dias" },
  { key: "30", label: "30 dias" },
  { key: "90", label: "90 dias" },
];

const LIMIT = 500;

/** Início do período em ISO (meia-noite local de N dias atrás). O fim fica aberto: tudo até agora. */
function since(period: Period) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (period !== "today") start.setDate(start.getDate() - (Number(period) - 1));
  return start.toISOString();
}

/** Ações que costumam pedir atenção do dono: aparecem marcadas. */
const ATTENTION = new Set<AuditAction>(["item_canceled", "discount_applied", "tab_canceled", "tab_reopened", "cash_difference", "lost_comanda"]);

type Data = Record<string, unknown>;

function parseData(raw: string | null): Data {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? (value as Data) : {};
  } catch {
    return {};
  }
}

const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0));
const money = (v: unknown) => formatMoney(num(v));
const methodLabel = (m: unknown) => PAYMENT_LABELS[String(m) as PaymentMethod] ?? String(m);

/** O que aconteceu, em uma linha, a partir do JSON gravado pela ação (RG-21). */
export function describe(entry: AuditEntry, data: Data): string {
  const comanda = data.comanda != null ? `Comanda ${data.comanda}` : null;
  switch (entry.action) {
    case "item_canceled":
      return [`${data.product ?? "Item"} (${money(data.totalCents)})`, comanda, data.stockReturned ? "voltou ao estoque" : null].filter(Boolean).join(" · ");
    case "discount_applied":
      return num(data.from) > 0 ? `Desconto de ${money(data.from)} para ${money(data.to)}` : `Desconto de ${money(data.to)}`;
    case "tab_canceled":
      return comanda ?? "Comanda";
    case "tab_reopened":
      return [comanda, `total ${money(data.totalCents)}`].filter(Boolean).join(" · ");
    case "lost_comanda":
      return [comanda, `taxa ${money(data.feeCents)}`].filter(Boolean).join(" · ");
    case "items_transferred":
      return `${data.items} ${num(data.items) === 1 ? "item" : "itens"} da comanda ${data.from} para a ${data.to}`;
    case "tabs_merged":
      return `Comanda ${data.from} juntada na ${data.to} (${data.items} ${num(data.items) === 1 ? "item" : "itens"})`;
    case "cash_opened":
      return `Troco inicial ${money(data.openingAmountCents)}`;
    case "cash_closed":
      return `Dinheiro esperado ${money(data.expectedCash)} · contado ${money(data.countedCash)} · recebido no turno ${money(data.totalReceived)}`;
    case "cash_difference": {
      const list = Array.isArray(data.differences) ? (data.differences as Data[]) : [];
      return list.map((d) => `${methodLabel(d.method)}: ${num(d.difference) > 0 ? "sobrou" : "faltou"} ${formatMoney(Math.abs(num(d.difference)))}`).join(" · ") || "Diferença no fechamento";
    }
    case "cash_withdrawal":
      return formatMoney(Math.abs(num(data.amountCents)));
    case "stock_adjusted":
      if (entry.entity === "stock_count") return `Contagem: ${data.adjusted} ${num(data.adjusted) === 1 ? "item ajustado" : "itens ajustados"}`;
      return `${entry.entityName ?? "Item"}: ${num(data.quantity) > 0 ? "+" : ""}${String(data.quantity ?? "").replace(".", ",")}`;
    case "price_changed":
      return `${entry.entityName ?? "Item"}: ${money(data.from)} → ${money(data.to)}`;
    case "tabs_paid_together":
      return `Comandas ${Array.isArray(data.comandas) ? (data.comandas as unknown[]).join(", ") : ""} · ${money(data.amountCents)}`;
    case "stock_produced":
      return `${data.consumed} ${num(data.consumed) === 1 ? "insumo usado" : "insumos usados"} → ${data.produced} ${num(data.produced) === 1 ? "item feito" : "itens feitos"} · custo ${money(data.costCents)}`;
    case "staff_paid": {
      const days = String(data.days ?? "").replace(".", ",");
      const method = data.method === "pix" ? "Pix" : data.method === "cash_drawer" ? "dinheiro do caixa" : "dinheiro";
      return `${data.name ?? "Funcionário"}: ${money(data.totalCents)} por ${method} · ${days} ${days === "1" ? "dia" : "dias"}`;
    }
    case "staff_adjustment":
    case "staff_adjustment_deleted":
      return `${data.name ? `${data.name}: ` : ""}${data.kind === "advance" ? "vale" : data.kind === "bonus" ? "bônus" : "extra"} de ${money(data.amountCents)}`;
    default:
      return entry.entity;
  }
}

/**
 * Auditoria (EQ-21, RG-21): cancelamentos, descontos, diferenças de caixa, reaberturas, comandas perdidas, ajustes de estoque
 * e mudanças de preço, com quem fez, quem aprovou, quando e o motivo. Só leitura. ?acao=<action> abre filtrado.
 */
export function AuditScreen() {
  const params = useSearchParams();
  const initialAction = params.get("acao");
  const [period, setPeriod] = useState<Period>("7");
  const [action, setAction] = useState<AuditAction | "">(initialAction && initialAction in AUDIT_LABELS ? (initialAction as AuditAction) : "");
  const [onlyAttention, setOnlyAttention] = useState(false);
  const from = useMemo(() => since(period), [period]);

  const list = useQuery({
    queryKey: ["audit", from, action],
    queryFn: () => AuditService.list({ from, action: action || null, limit: LIMIT }),
  });

  const rows = (list.data?.items ?? []).filter((e) => !onlyAttention || ATTENTION.has(e.action));

  return (
    <>
      <PageHeader
        title="Auditoria"
        description="Tudo o que mexe em dinheiro ou estoque fora do normal fica registrado aqui, com quem fez e o motivo. Ninguém apaga."
        actions={
          <div role="radiogroup" aria-label="Período" className="flex max-w-full overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-inset ring-gray-450">
            {PERIODS.map((p) => (
              <button key={p.key} type="button" role="radio" aria-checked={period === p.key} onClick={() => setPeriod(p.key)}
                className={cn("h-10 rounded-lg px-4 text-sm font-semibold", period === p.key ? "bg-black-800 text-white" : "hover:bg-gray-200")}>
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      <Card className="p-0">
        <div className="flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
          <SelectField label="Tipo de registro" value={action} onChange={(v) => setAction(v as AuditAction | "")} className="w-full sm:w-72">
            <option value="">Todos</option>
            {(Object.keys(AUDIT_LABELS) as AuditAction[]).map((a) => <option key={a} value={a}>{AUDIT_LABELS[a]}</option>)}
          </SelectField>
          <label className="flex h-12 items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={onlyAttention} onChange={(e) => setOnlyAttention(e.target.checked)} className="size-5 accent-black-800" />
            Só cancelamentos, descontos, reaberturas e diferenças
          </label>
        </div>

        {list.error && <Notice tone="error" className="mx-5 mb-5">{parseApiError(list.error).firstMessage()}</Notice>}

        <div className="overflow-x-auto"><table className="w-full text-sm min-w-[36rem]">
          <thead>
            <tr className="border-y border-gray-400 text-left text-xs uppercase tracking-wide text-gray-700">
              <th className="px-5 py-3 font-semibold">Quando</th>
              <th className="py-3 font-semibold">O que aconteceu</th>
              <th className="py-3 font-semibold">Motivo</th>
              <th className="py-3 font-semibold">Quem fez</th>
              <th className="px-5 py-3 font-semibold">Quem aprovou</th>
            </tr>
          </thead>
          <tbody>
            {list.isLoading && <tr><td colSpan={5} className="px-5 py-8 text-center text-gray-700">Carregando…</td></tr>}
            {!list.isLoading && rows.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-gray-700">Nenhum registro no período.</td></tr>}
            {rows.map((entry) => {
              const data = parseData(entry.data);
              const reason = typeof data.reason === "string" && data.reason.trim() ? data.reason : null;
              const attention = ATTENTION.has(entry.action);
              return (
                <tr key={entry.id} className="border-b border-gray-400 align-top last:border-0">
                  <td className="whitespace-nowrap px-5 py-3 tabular-nums text-gray-700">{formatWhen(entry.createdAt)}</td>
                  <td className="py-3 pr-4">
                    <span className={cn("mb-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold",
                      attention ? "bg-support-ambar-bg text-support-ambar" : "bg-gray-200 text-gray-800")}>
                      {AUDIT_LABELS[entry.action] ?? entry.action}
                    </span>
                    <p>{describe(entry, data)}</p>
                  </td>
                  <td className="max-w-[260px] py-3 pr-4">{reason ? `“${reason}”` : <span className="text-gray-700">—</span>}</td>
                  <td className="py-3 pr-4">{entry.actorName ?? <span className="text-gray-700">Sistema</span>}</td>
                  <td className="px-5 py-3">{entry.approvedByName ?? <span className="text-gray-700">—</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
        {list.data && list.data.items.length >= LIMIT && (
          <p className="border-t border-gray-400 px-5 py-3 text-sm text-gray-700">Mostrando os {LIMIT} registros mais recentes. Escolha um período menor ou um tipo para ver os outros.</p>
        )}
      </Card>
    </>
  );
}
