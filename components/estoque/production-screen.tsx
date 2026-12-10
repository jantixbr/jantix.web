"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/dialog";
import { ArrowLeftIcon, CheckIcon, PlusIcon, XIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { UNIT_LABELS } from "@/lib/api/types/stock";
import { formatMoney } from "@/lib/money";
import { formatQty, parseQty, qtyInput } from "@/lib/quantity";
import { StockService } from "@/lib/services/StockService";
import { cn } from "@/lib/utils";

import { QtyField, stockKeys, useStockItems } from "./shared";

type Line = { key: number; stockItemId: string; quantity: string; perUnit: number | null };
let nextKey = 1;

/**
 * Produção (ES-28 a ES-31): o espetinho montado na casa. Escolhe o produto e a quantidade feita; os insumos vêm
 * da última produção (ou da matéria-prima cadastrada) na mesma proporção. O rendimento real vai para o custo de cada um.
 */
export function ProductionScreen() {
  const queryClient = useQueryClient();
  const items = useStockItems();
  const stock = useMemo(() => (items.data?.items ?? []).filter((i) => i.active), [items.data]);
  const byId = useMemo(() => new Map(stock.map((i) => [i.id, i])), [stock]);
  // Primeiro o que é feito na casa, depois os espetinhos, depois o resto.
  const products = useMemo(
    () => [...stock].sort((a, b) => Number(!!b.sourceItemId) - Number(!!a.sourceItemId) || Number(b.group === "skewer") - Number(a.group === "skewer") || a.name.localeCompare(b.name, "pt-BR")),
    [stock],
  );

  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [done, setDone] = useState<string | null>(null);

  const suggestion = useQuery({
    queryKey: stockKeys.suggestion(productId),
    queryFn: () => StockService.productionSuggestion(productId),
    enabled: !!productId,
  });

  useEffect(() => {
    if (!suggestion.data) return;
    const s = suggestion.data;
    setQuantity(s.producedQuantity > 0 ? qtyInput(s.producedQuantity) : "");
    setLines(s.consumed.map((c) => ({ key: nextKey++, stockItemId: c.stockItemId, quantity: qtyInput(c.quantity), perUnit: c.perUnit })));
  }, [suggestion.data]);

  // ES-29: mudou a quantidade feita, os insumos acompanham a proporção.
  function changeQuantity(value: string) {
    setQuantity(value);
    const produced = parseQty(value);
    if (produced === null) return;
    setLines((prev) => prev.map((l) => (l.perUnit ? { ...l, quantity: qtyInput(Math.round(l.perUnit * produced * 1000) / 1000) } : l)));
  }

  const product = byId.get(productId);
  const produced = parseQty(quantity) ?? 0;
  const valid = !!product && produced > 0 && lines.length > 0 && lines.every((l) => l.stockItemId && l.stockItemId !== productId && (parseQty(l.quantity) ?? 0) > 0)
    && new Set(lines.map((l) => l.stockItemId)).size === lines.length;
  const estimated = lines.reduce((sum, l) => sum + (parseQty(l.quantity) ?? 0) * (byId.get(l.stockItemId)?.avgCostCents ?? 0), 0);

  const save = useMutation({
    mutationFn: () => StockService.produce(
      lines.map((l) => ({ stockItemId: l.stockItemId, quantity: parseQty(l.quantity)! })),
      [{ stockItemId: productId, quantity: produced }],
    ),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["stock"] });
      queryClient.invalidateQueries({ queryKey: stockKeys.list });
      setDone(`${formatQty(produced, product?.unit)} de ${product?.name} no estoque. Custo de cada: ${formatMoney(Math.round(result.costCents / produced))}.`);
      setQuantity("");
      setLines([]);
      setProductId("");
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setDone(null);
    save.mutate();
  }

  const source = suggestion.data?.source;

  return (
    <>
      <PageHeader
        title="Produção"
        description="Espetinhos montados na casa: tira a carne do estoque e põe os espetinhos."
        actions={
          <Link href="/estoque" className="inline-flex h-12 items-center gap-2 rounded-xl px-4 font-semibold hover:bg-gray-200">
            <ArrowLeftIcon className="size-5" /> Estoque
          </Link>
        }
      />

      {done && <Notice tone="success" className="mb-6">{done}</Notice>}

      <form onSubmit={submit} className="grid max-w-5xl items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <Card className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
            <h2 className="font-display sm:col-span-2 text-xl">O que foi feito</h2>
            <SelectField label="Produto" value={productId} onChange={(v) => { setProductId(v); setDone(null); }}>
              <option value="">Escolha o espetinho</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.sourceItemId ? " (feito na casa)" : ""}</option>)}
            </SelectField>
            <QtyField id="produced" label="Quantidade feita" value={quantity} onChange={changeQuantity} unit={product ? UNIT_LABELS[product.unit] : undefined} />
            {product && <p className="text-sm text-gray-700 sm:col-span-2">Tem {formatQty(product.currentQuantity, product.unit)} agora.</p>}
          </Card>

          <Card className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-xl">Insumos usados</h2>
              {source === "last" && suggestion.data?.producedAt && (
                <p className="text-sm text-gray-700">
                  Sugeridos pela última produção ({new Date(suggestion.data.producedAt).toLocaleDateString("pt-BR")}), na mesma proporção.
                </p>
              )}
              {source === "source" && <p className="text-sm text-gray-700">Sugeridos pela matéria-prima cadastrada no item.</p>}
              {source === "none" && <p className="text-sm text-gray-700">Primeira produção deste item: informe o que foi usado.</p>}
            </div>
            {suggestion.error && <Notice tone="error">{parseApiError(suggestion.error).firstMessage()}</Notice>}

            {lines.map((line) => {
              const item = byId.get(line.stockItemId);
              return (
                <div key={line.key} className="grid grid-cols-[minmax(0,1fr)_36px] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_180px_36px]">
                  <SelectField className="col-span-2 sm:col-span-1" label="Insumo" value={line.stockItemId} onChange={(v) => setLines((prev) => prev.map((l) => (l.key === line.key ? { ...l, stockItemId: v, perUnit: null } : l)))}>
                    <option value="">Escolha</option>
                    {stock.filter((i) => i.id !== productId).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                  </SelectField>
                  <QtyField
                    id={`c-${line.key}`}
                    label="Quantidade"
                    value={line.quantity}
                    onChange={(v) => setLines((prev) => prev.map((l) => (l.key === line.key ? { ...l, quantity: v, perUnit: null } : l)))}
                    unit={item ? UNIT_LABELS[item.unit] : undefined}
                  />
                  <button type="button" onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))} aria-label="Tirar insumo" className="mb-1.5 rounded-lg p-1.5 text-gray-700 hover:bg-gray-200">
                    <XIcon className="size-5" />
                  </button>
                  {item && (
                    <p className={cn("col-span-3 -mt-1 text-xs", (parseQty(line.quantity) ?? 0) > item.currentQuantity ? "font-semibold text-support-red" : "text-gray-700")}>
                      Tem {formatQty(item.currentQuantity, item.unit)}
                      {(parseQty(line.quantity) ?? 0) > item.currentQuantity && " no sistema, menos que o usado: confira a entrada de mercadoria"}
                    </p>
                  )}
                </div>
              );
            })}

            <Button type="button" variant="ghost" className="self-start" disabled={!productId}
              onClick={() => setLines((prev) => [...prev, { key: nextKey++, stockItemId: "", quantity: "", perUnit: null }])}>
              <PlusIcon className="size-4" /> Adicionar insumo
            </Button>
          </Card>
        </div>

        <Card className="flex flex-col gap-4 xl:sticky xl:top-8">
          <h2 className="font-display text-xl">Custo</h2>
          <div className="flex items-baseline justify-between">
            <span className="text-gray-700">Insumos</span>
            <span className="font-display text-2xl tabular-nums">{formatMoney(Math.round(estimated))}</span>
          </div>
          <div className="flex items-baseline justify-between border-t border-gray-400 pt-3">
            <span className="text-gray-700">Cada {product ? UNIT_LABELS[product.unit] : "un"}</span>
            <span className="font-semibold tabular-nums">{produced > 0 ? formatMoney(Math.round(estimated / produced)) : "—"}</span>
          </div>
          <p className="text-sm text-gray-700">Rendeu menos que o esperado? O custo de cada espeto sobe; não conta como perda.</p>
          {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
          <Button type="submit" size="lg" loading={save.isPending} disabled={!valid}>
            {!save.isPending && <CheckIcon className="size-5" />} Registrar produção
          </Button>
        </Card>
      </form>
    </>
  );
}
