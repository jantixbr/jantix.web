"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { MoneyField, Toggle } from "@/components/caixa/shared";
import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/dialog";
import { ArrowLeftIcon, CheckIcon, ListIcon, PlusIcon, XIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { Purchase, PURCHASE_PAYMENT_LABELS, PurchasePaymentMethod, UNIT_LABELS } from "@/lib/api/types/stock";
import { businessToday, formatMoney, moneyInput, parseMoney } from "@/lib/money";
import { formatQty, parseQty, qtyInput } from "@/lib/quantity";
import { PurchasingService } from "@/lib/services/PurchasingService";
import { cn } from "@/lib/utils";

import { QtyField, stockKeys, useStockItems } from "./shared";

type Line = { key: number; stockItemId: string; quantity: string; price: string };

const METHODS: PurchasePaymentMethod[] = ["pix", "cash", "debit", "credit", "boleto"];
let nextKey = 1;

/**
 * Entrada de mercadoria (ES-17 a ES-19b): fornecedor, data e forma de pagamento; itens com quantidade e preço;
 * "Puxar da lista de compras"; e a opção, ligada por padrão, de lançar a despesa. Os itens comprados saem da lista.
 */
export function PurchaseScreen() {
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const items = useStockItems();
  const suppliers = useQuery({ queryKey: stockKeys.suppliers, queryFn: () => PurchasingService.suppliers() });
  const today = businessToday();

  const [supplierId, setSupplierId] = useState("");
  const [newSupplier, setNewSupplier] = useState("");
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<PurchasePaymentMethod>("pix");
  const [lines, setLines] = useState<Line[]>([]);
  const [createExpense, setCreateExpense] = useState(true);
  const [done, setDone] = useState<Purchase | null>(null);

  const stock = useMemo(() => (items.data?.items ?? []).filter((i) => i.active), [items.data]);
  const byId = useMemo(() => new Map(stock.map((i) => [i.id, i])), [stock]);

  // Veio do botão "Entrada" de um item da tabela.
  useEffect(() => {
    const itemId = params.get("item");
    if (itemId && lines.length === 0 && byId.has(itemId)) setLines([{ key: nextKey++, stockItemId: itemId, quantity: "", price: "" }]);
  }, [byId, lines.length, params]);

  const pull = useMutation({
    mutationFn: () => PurchasingService.list(),
    onSuccess: (list) => {
      const fromList = list.items
        .filter((i) => i.stockItemId && byId.has(i.stockItemId))
        .map((i) => {
          const avg = byId.get(i.stockItemId!)?.avgCostCents ?? 0;
          return { stockItemId: i.stockItemId!, quantity: qtyInput(i.boughtQty ?? i.qtyToBuy), price: i.unitPriceCents ? moneyInput(i.unitPriceCents) : avg ? moneyInput(avg) : "" };
        });
      setLines((prev) => {
        // A linha que já existe fica, completando o que estiver vazio; o resto da lista entra no fim.
        const merged = prev.filter((l) => l.stockItemId).map((l) => {
          const found = fromList.find((f) => f.stockItemId === l.stockItemId);
          return found ? { ...l, quantity: l.quantity || found.quantity, price: l.price || found.price } : l;
        });
        const present = new Set(merged.map((l) => l.stockItemId));
        return [...merged, ...fromList.filter((f) => !present.has(f.stockItemId)).map((f) => ({ key: nextKey++, ...f }))];
      });
    },
  });

  const totals = lines.map((l) => Math.round((parseQty(l.quantity) ?? 0) * (parseMoney(l.price) ?? 0)));
  const total = totals.reduce((a, b) => a + b, 0);
  const valid = lines.length > 0 && lines.every((l) => l.stockItemId && (parseQty(l.quantity) ?? 0) > 0 && parseMoney(l.price) !== null);

  const save = useMutation({
    mutationFn: async () => {
      let supplier = supplierId || null;
      if (supplierId === "new" && newSupplier.trim()) supplier = (await PurchasingService.createSupplier(newSupplier.trim())).id;
      return PurchasingService.createPurchase({
        supplierId: supplier === "new" ? null : supplier,
        items: lines.map((l) => ({ stockItemId: l.stockItemId, quantity: parseQty(l.quantity)!, unitCostCents: parseMoney(l.price)! })),
        paymentMethod: method,
        paid: method !== "boleto",
        createExpense,
        purchasedOn: date,
      });
    },
    onSuccess: (purchase) => {
      queryClient.invalidateQueries({ queryKey: ["stock"] });
      queryClient.invalidateQueries({ queryKey: ["purchasing"] });
      queryClient.invalidateQueries({ queryKey: ["finance"] });
      setDone(purchase);
      setLines([]);
    },
  });

  function update(key: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setDone(null);
    save.mutate();
  }

  return (
    <>
      <PageHeader
        title="Entrada de mercadoria"
        description="Soma no estoque, atualiza o custo médio e tira os itens da lista de compras."
        actions={
          <Link href="/estoque" className="inline-flex h-12 items-center gap-2 rounded-xl px-4 font-semibold hover:bg-gray-200">
            <ArrowLeftIcon className="size-5" /> Estoque
          </Link>
        }
      />

      {done && (
        <Notice tone="success" className="mb-6">
          Entrada de {formatMoney(done.totalCents)} registrada{done.financialEntryId ? " e lançada no financeiro" : ", sem despesa"}.{" "}
          <Link href="/estoque" className="underline">Ver o estoque</Link>
        </Notice>
      )}

      <form onSubmit={submit} className="grid grid-cols-[1fr_320px] items-start gap-6">
        <div className="flex flex-col gap-6">
          <Card className="grid grid-cols-2 gap-4">
            <h2 className="col-span-2 font-display text-xl">Dados da compra</h2>
            <SelectField label="Fornecedor" value={supplierId} onChange={setSupplierId}>
              <option value="">Sem fornecedor</option>
              {(suppliers.data?.items ?? []).filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              <option value="new">+ Cadastrar fornecedor</option>
            </SelectField>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="purchase-date" className="text-sm font-semibold">Data da compra</label>
              <input id="purchase-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)}
                className="h-12 rounded-xl border border-gray-450 bg-white px-4 focus:border-black-800 focus:outline-none" />
            </div>
            {supplierId === "new" && (
              <div className="col-span-2 flex flex-col gap-1.5">
                <label htmlFor="new-supplier" className="text-sm font-semibold">Nome do fornecedor novo</label>
                <input id="new-supplier" value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} maxLength={120} autoFocus
                  className="h-12 rounded-xl border border-gray-450 bg-white px-4 focus:border-black-800 focus:outline-none" />
              </div>
            )}
            <div className="col-span-2 flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Forma de pagamento</span>
              <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-5 gap-2">
                {METHODS.map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
                    className={cn("h-11 rounded-xl font-semibold ring-1 ring-inset ring-gray-450", method === m ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200")}>
                    {PURCHASE_PAYMENT_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          <Card className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl">Itens comprados</h2>
              <Button type="button" variant="secondary" loading={pull.isPending} onClick={() => pull.mutate()}>
                <ListIcon className="size-4" /> Puxar da lista de compras
              </Button>
            </div>
            {pull.error && <Notice tone="error">{parseApiError(pull.error).firstMessage()}</Notice>}
            {pull.isSuccess && pull.data.items.filter((i) => i.stockItemId).length === 0 && <Notice>A lista de compras está vazia.</Notice>}

            {lines.map((line, index) => {
              const item = byId.get(line.stockItemId);
              return (
                <div key={line.key} className="grid grid-cols-[1fr_150px_170px_110px_36px] items-end gap-3 border-t border-gray-400 pt-4">
                  <SelectField label="Item" value={line.stockItemId} onChange={(v) => update(line.key, { stockItemId: v })}>
                    <option value="">Escolha</option>
                    {stock.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                  </SelectField>
                  <QtyField id={`q-${line.key}`} label="Quantidade" value={line.quantity} onChange={(v) => update(line.key, { quantity: v })} unit={item ? UNIT_LABELS[item.unit] : undefined} />
                  <MoneyField id={`p-${line.key}`} label={item ? `Preço por ${UNIT_LABELS[item.unit]}` : "Preço"} value={line.price} onChange={(v) => update(line.key, { price: v })} />
                  <div className="flex h-12 flex-col justify-center text-right">
                    <span className="text-xs text-gray-700">Total</span>
                    <span className="font-semibold tabular-nums">{formatMoney(totals[index])}</span>
                  </div>
                  <button type="button" onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))} aria-label="Tirar item"
                    className="mb-1.5 rounded-lg p-1.5 text-gray-700 hover:bg-gray-200">
                    <XIcon className="size-5" />
                  </button>
                  {item && <p className="col-span-5 -mt-1 text-xs text-gray-700">Tem {formatQty(item.currentQuantity, item.unit)} · custo médio {formatMoney(item.avgCostCents)}</p>}
                </div>
              );
            })}

            <Button type="button" variant="ghost" className="self-start" onClick={() => setLines((prev) => [...prev, { key: nextKey++, stockItemId: "", quantity: "", price: "" }])}>
              <PlusIcon className="size-4" /> Adicionar item
            </Button>
          </Card>
        </div>

        <Card className="sticky top-8 flex flex-col gap-4">
          <h2 className="font-display text-xl">Resumo</h2>
          <div className="flex items-baseline justify-between">
            <span className="text-gray-700">{lines.length} {lines.length === 1 ? "item" : "itens"}</span>
            <span className="font-display text-3xl tabular-nums">{formatMoney(total)}</span>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-xl bg-gray-200 p-4 text-sm font-semibold">
            Lançar também como despesa no financeiro
            <Toggle checked={createExpense} onChange={setCreateExpense} label="Lançar também como despesa no financeiro" />
          </label>
          {method === "boleto" && createExpense && <p className="text-sm text-gray-700">No boleto, a despesa fica a pagar.</p>}
          {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
          <Button type="submit" size="lg" loading={save.isPending} disabled={!valid || (supplierId === "new" && !newSupplier.trim())}>
            {!save.isPending && <CheckIcon className="size-5" />} Confirmar entrada
          </Button>
        </Card>
      </form>
    </>
  );
}
