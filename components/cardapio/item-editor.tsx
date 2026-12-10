"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { MoneyField, Toggle } from "@/components/caixa/shared";
import { Card } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { CheckIcon, PlusIcon, XIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { Station, StationKind } from "@/lib/api/types/floor";
import { MenuCategory, MenuProduct, SaleType, UpdateProductPayload } from "@/lib/api/types/menu";
import { StockItem, UNIT_LABELS } from "@/lib/api/types/stock";
import { formatMoney, moneyInput, parseMoney } from "@/lib/money";
import { formatQty, parseQty, qtyInput } from "@/lib/quantity";
import { MenuService } from "@/lib/services/MenuService";
import { cn } from "@/lib/utils";

type RecipeRow = { key: number; stockItemId: string; quantity: string };
type OptionRow = { key: number; group: string; name: string; delta: string };

type Draft = {
  name: string;
  code: string;
  categoryId: string;
  saleType: SaleType;
  price: string;
  destination: string; // id da estação ou "direct"
  active: boolean;
  recipe: RecipeRow[];
  options: OptionRow[];
};

const DIRECT = "direct";

const KIND_HINTS: Record<StationKind, string> = {
  grill: "Aparece na TV da churrasqueira.",
  kitchen: "Aparece na TV da cozinha.",
  bar: "Vai para o bar.",
  other: "Vai para esta estação.",
};

let seq = 0;
const nextKey = () => ++seq;

function toDraft(p: MenuProduct | null, defaultCategoryId: string): Draft {
  if (!p) {
    return { name: "", code: "", categoryId: defaultCategoryId, saleType: "unit", price: "", destination: DIRECT, active: true, recipe: [], options: [] };
  }
  const price = p.saleType === "weight" ? p.pricePerKgCents : p.priceCents;
  return {
    name: p.name,
    code: p.code ?? "",
    categoryId: p.categoryId,
    saleType: p.saleType,
    price: price != null ? moneyInput(price) : "",
    destination: p.stationId ?? DIRECT,
    active: p.active,
    recipe: p.recipe.map((r) => ({ key: nextKey(), stockItemId: r.stockItemId, quantity: qtyInput(r.quantity) })),
    options: p.options.map((o) => ({ key: nextKey(), group: o.group, name: o.name, delta: o.priceDeltaCents ? moneyInput(o.priceDeltaCents) : "" })),
  };
}

/** Versão comparável do rascunho (sem as chaves de linha), para saber se mudou algo. */
function snapshot(d: Draft) {
  return JSON.stringify({
    ...d,
    name: d.name.trim(),
    code: d.code.trim(),
    price: parseMoney(d.price),
    recipe: d.recipe.map((r) => [r.stockItemId, parseQty(r.quantity)]),
    options: d.options.map((o) => [o.group.trim(), o.name.trim(), parseMoney(o.delta) ?? 0]),
  });
}

/**
 * Edição de um item do cardápio (ES-02 a ES-09). Item novo: tudo vai num POST só.
 * Item existente: o PATCH leva só o que mudou (preço novo vale para os próximos pedidos e fica na auditoria, ES-07);
 * opções e receita são trocadas inteiras quando mudam.
 */
export function ItemEditor({ product, defaultCategoryId, categories, stations, stockItems, onDirtyChange, onClose, onCreated }: {
  product: MenuProduct | null;
  defaultCategoryId: string;
  categories: MenuCategory[];
  stations: Station[];
  stockItems: StockItem[];
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const [initial, setInitial] = useState(() => toDraft(product, defaultCategoryId));
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  // Depois de salvar, a versão nova do servidor vira a base.
  useEffect(() => {
    if (product && saved) {
      const fresh = toDraft(product, defaultCategoryId);
      setInitial(fresh);
      setDraft(fresh);
    }
  }, [defaultCategoryId, product, saved]);

  const dirty = useMemo(() => snapshot(draft) !== snapshot(initial), [draft, initial]);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const stockById = useMemo(() => new Map(stockItems.map((i) => [i.id, i])), [stockItems]);
  const activeStations = stations.filter((s) => s.active || s.id === draft.destination);
  const isNew = !product;
  const weight = draft.saleType === "weight";

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setSaved(false);
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  }

  // ES-06: custo pelo custo médio do estoque (por unidade vendida, ou por kg nos itens por peso).
  const priceCents = parseMoney(draft.price);
  const costCents = draft.recipe.reduce((sum, r) => {
    const item = stockById.get(r.stockItemId);
    const qty = parseQty(r.quantity) ?? 0;
    return item ? sum + qty * item.avgCostCents : sum;
  }, 0);
  const missingCost = draft.recipe.some((r) => {
    const item = stockById.get(r.stockItemId);
    return item && item.avgCostCents === 0;
  });
  const margin = priceCents && priceCents > 0 ? (priceCents - costCents) / priceCents : null;

  function validate() {
    const e: Record<string, string> = {};
    if (draft.name.trim().length < 2) e.name = "Informe o nome do item.";
    if (!draft.categoryId) e.categoryId = "Escolha a categoria.";
    if (priceCents == null || priceCents < 0 || (weight && priceCents === 0)) e.price = weight ? "Informe o preço do quilo." : "Informe o preço.";
    const ids = new Set<string>();
    draft.recipe.forEach((r) => {
      const qty = parseQty(r.quantity);
      if (!r.stockItemId) e[`recipe-${r.key}`] = "Escolha o ingrediente.";
      else if (ids.has(r.stockItemId)) e[`recipe-${r.key}`] = "Ingrediente repetido.";
      else if (qty == null || qty <= 0) e[`recipe-${r.key}`] = "Informe a quantidade.";
      ids.add(r.stockItemId);
    });
    draft.options.forEach((o) => {
      if (!o.group.trim() || !o.name.trim()) e[`option-${o.key}`] = "Informe o grupo e o nome da opção.";
      else if ((parseMoney(o.delta) ?? 0) < 0) e[`option-${o.key}`] = "Acréscimo inválido.";
    });
    return e;
  }

  const save = useMutation({
    mutationFn: async () => {
      const recipe = draft.recipe.map((r) => ({ stockItemId: r.stockItemId, quantity: parseQty(r.quantity) ?? 0 }));
      const options = draft.options.map((o) => ({ group: o.group.trim(), name: o.name.trim(), priceDeltaCents: parseMoney(o.delta) ?? 0 }));
      const stationId = draft.destination === DIRECT ? null : draft.destination;

      if (!product) {
        const created = await MenuService.createProduct({
          categoryId: draft.categoryId,
          name: draft.name.trim(),
          code: draft.code.trim() || null,
          saleType: draft.saleType,
          priceCents: weight ? null : priceCents,
          pricePerKgCents: weight ? priceCents : null,
          stationId,
          options,
          recipe,
        });
        // Item novo fora de venda: o POST cria ativo, então desliga em seguida.
        if (!draft.active) await MenuService.updateProduct(created.id, { active: false });
        return created.id;
      }

      const patch: UpdateProductPayload = {};
      if (draft.name.trim() !== initial.name) patch.name = draft.name.trim();
      if (draft.code.trim() !== initial.code) patch.code = draft.code.trim();
      if (draft.categoryId !== initial.categoryId) patch.categoryId = draft.categoryId;
      if (priceCents !== parseMoney(initial.price)) {
        if (weight) patch.pricePerKgCents = priceCents ?? 0;
        else patch.priceCents = priceCents ?? 0;
      }
      if (draft.destination !== initial.destination) {
        if (stationId) patch.stationId = stationId;
        else patch.clearStation = true;
      }
      if (draft.active !== initial.active) patch.active = draft.active;

      if (Object.keys(patch).length > 0) await MenuService.updateProduct(product.id, patch);

      const before = JSON.parse(snapshot(initial));
      const after = JSON.parse(snapshot(draft));
      if (JSON.stringify(before.options) !== JSON.stringify(after.options)) await MenuService.setOptions(product.id, options);
      if (JSON.stringify(before.recipe) !== JSON.stringify(after.recipe)) await MenuService.setRecipe(product.id, recipe);
      return product.id;
    },
    onSuccess: async (id) => {
      await queryClient.invalidateQueries({ queryKey: ["menu"] });
      setSaved(true);
      if (isNew) onCreated(id);
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    save.mutate();
  }

  function discard() {
    save.reset();
    setErrors({});
    if (isNew) onClose();
    else setDraft(initial);
  }

  const lastGroup = draft.options.at(-1)?.group ?? "";

  return (
    <Card className="p-0">
      <form onSubmit={submit} noValidate>
        <div className="flex items-start justify-between gap-4 border-b border-gray-400 p-5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-700">{isNew ? "Novo item" : "Editar item"}</p>
            <h2 className="truncate font-display text-2xl">{draft.name.trim() || "Sem nome"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar edição" className="rounded-lg p-1.5 text-gray-700 hover:bg-gray-200">
            <XIcon className="size-5" />
          </button>
        </div>

        <div className="flex flex-col gap-6 p-4 sm:p-5 xl:max-h-[calc(100dvh-220px)] xl:overflow-y-auto">
          {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
          {saved && !dirty && <Notice tone="success">Item salvo. Preço novo vale para os próximos pedidos.</Notice>}

          <div className="flex items-center justify-between gap-4 rounded-xl bg-gray-100 px-4 py-3">
            <div>
              <p className="font-semibold">À venda</p>
              <p className="text-sm text-gray-700">{draft.active ? "Aparece no app do garçom." : "Fora de venda: some do app, sem apagar."}</p>
            </div>
            <Toggle checked={draft.active} label="À venda" onChange={(v) => set("active", v)} />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
            <Field label="Nome" value={draft.name} onChange={(e) => set("name", e.target.value)} error={errors.name} maxLength={80} />
            <Field label="Código" value={draft.code} onChange={(e) => set("code", e.target.value)} maxLength={10} hint="Opcional" />
          </div>

          <SelectField label="Categoria" value={draft.categoryId} onChange={(v) => set("categoryId", v)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{!c.active ? " (oculta)" : ""}</option>)}
          </SelectField>

          {isNew && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold">Como é vendido</p>
              <div role="radiogroup" aria-label="Como é vendido" className="grid grid-cols-2 gap-2">
                {([["unit", "Por unidade", "Espetinho, bebida, porção"], ["weight", "Por quilo", "Vai para a pesagem"]] as const).map(([key, label, hint]) => (
                  <button key={key} type="button" role="radio" aria-checked={draft.saleType === key} onClick={() => set("saleType", key)}
                    className={cn("rounded-xl p-3 text-left ring-1 ring-inset ring-gray-450", draft.saleType === key ? "bg-signal-100 ring-2 ring-black-800" : "bg-white hover:bg-gray-200")}>
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-xs text-gray-700">{hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <MoneyField id="item-price" label={weight ? "Preço do quilo" : "Preço"} value={draft.price} onChange={(v) => set("price", v)}
              hint={!isNew && draft.price !== initial.price ? "O preço novo vale só para os próximos pedidos." : weight ? "O valor do prato sai do peso na balança." : undefined} />
            {errors.price && <p className="mt-1 text-sm text-support-red">{errors.price}</p>}
          </div>

          {/* ES-03, RG-12: para onde o pedido vai. */}
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold">Destino do pedido</p>
            <div role="radiogroup" aria-label="Destino do pedido" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {activeStations.map((s) => (
                <DestinationButton key={s.id} active={draft.destination === s.id} label={s.name} hint={KIND_HINTS[s.kind]} onClick={() => set("destination", s.id)} />
              ))}
              <DestinationButton active={draft.destination === DIRECT} label="Direto" hint="Sem preparo (ex.: bebida)." onClick={() => set("destination", DIRECT)} />
            </div>
          </div>

          {/* ES-05, ES-06: receita, custo e margem. */}
          <section className="flex flex-col gap-3" aria-labelledby="recipe-title">
            <div>
              <h3 id="recipe-title" className="font-bold">Receita: o que sai do estoque</h3>
              <p className="text-sm text-gray-700">{weight ? "Quantidade por quilo vendido." : "Quantidade por unidade vendida."}</p>
            </div>
            {draft.recipe.length === 0 && <p className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-700">Sem receita: a venda não baixa nada do estoque.</p>}
            <ul className="flex flex-col gap-3">
              {draft.recipe.map((r, index) => {
                const item = stockById.get(r.stockItemId);
                const error = errors[`recipe-${r.key}`];
                return (
                  <li key={r.key} className="flex flex-col gap-1.5 rounded-xl ring-1 ring-inset ring-gray-400 p-3">
                    <div className="flex items-end gap-2">
                      <SelectField className="min-w-0 flex-1" label={`Ingrediente ${index + 1}`} value={r.stockItemId}
                        onChange={(v) => set("recipe", draft.recipe.map((x) => (x.key === r.key ? { ...x, stockItemId: v } : x)))}>
                        <option value="">Escolha…</option>
                        {stockItems.filter((i) => i.active || i.id === r.stockItemId).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                      </SelectField>
                      <div className="flex w-32 flex-col gap-1.5">
                        <label htmlFor={`qty-${r.key}`} className="text-sm font-semibold">Quantidade</label>
                        <div className="flex h-12 items-center gap-1 rounded-xl border border-gray-450 bg-white px-3 focus-within:border-black-800">
                          <input id={`qty-${r.key}`} inputMode="decimal" value={r.quantity}
                            onChange={(e) => set("recipe", draft.recipe.map((x) => (x.key === r.key ? { ...x, quantity: e.target.value.replace(/[^\d,.]/g, "") } : x)))}
                            className="w-full bg-transparent text-right font-semibold focus:outline-none" />
                          <span className="text-sm text-gray-700">{item ? UNIT_LABELS[item.unit] : ""}</span>
                        </div>
                      </div>
                      <button type="button" onClick={() => set("recipe", draft.recipe.filter((x) => x.key !== r.key))} aria-label={`Remover ${item?.name ?? "ingrediente"}`}
                        className="mb-1 rounded-lg p-2.5 text-gray-700 hover:bg-gray-200">
                        <XIcon className="size-5" />
                      </button>
                    </div>
                    {item && (
                      <p className={cn("text-xs", item.low ? "font-semibold text-support-red" : "text-gray-700")}>
                        Tem {formatQty(item.currentQuantity, item.unit)} em estoque{item.low ? " (abaixo do mínimo)" : ""}
                        {item.avgCostCents > 0 && ` · custo médio ${formatMoney(item.avgCostCents)}/${UNIT_LABELS[item.unit]}`}
                      </p>
                    )}
                    {error && <p className="text-sm text-support-red">{error}</p>}
                  </li>
                );
              })}
            </ul>
            <Button type="button" variant="secondary" className="self-start"
              onClick={() => set("recipe", [...draft.recipe, { key: nextKey(), stockItemId: "", quantity: "" }])}>
              <PlusIcon className="size-4" /> Adicionar ingrediente
            </Button>

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-gray-100 p-4">
              <div>
                <p className="text-sm text-gray-700">Custo estimado{weight ? " por kg" : ""}</p>
                <p className="font-display text-2xl tabular-nums">{draft.recipe.length ? formatMoney(Math.round(costCents)) : "—"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-700">Margem</p>
                <p className={cn("font-display text-2xl tabular-nums", margin != null && margin < 0 && "text-support-red")}>
                  {margin != null && draft.recipe.length ? `${Math.round(margin * 100)}%` : "—"}
                </p>
                {margin != null && draft.recipe.length > 0 && priceCents != null && (
                  <p className="text-xs text-gray-700">Sobra {formatMoney(Math.round(priceCents - costCents))} {weight ? "por kg" : "por unidade"}</p>
                )}
              </div>
              {missingCost && <p className="col-span-2 text-xs text-gray-700">Algum ingrediente ainda não tem custo: ele entra na primeira entrada de mercadoria.</p>}
            </div>
          </section>

          {/* ES-09: opções com acréscimo opcional. */}
          <section className="flex flex-col gap-3" aria-labelledby="options-title">
            <div>
              <h3 id="options-title" className="font-bold">Opções</h3>
              <p className="text-sm text-gray-700">Ex.: grupo &quot;Ponto da carne&quot; com mal passada, ao ponto e bem passada.</p>
            </div>
            <ul className="flex flex-col gap-2">
              {draft.options.map((o) => {
                const error = errors[`option-${o.key}`];
                const update = (patch: Partial<OptionRow>) => set("options", draft.options.map((x) => (x.key === o.key ? { ...x, ...patch } : x)));
                return (
                  <li key={o.key} className="flex flex-col gap-1">
                    <div className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_auto]">
                      <input aria-label="Grupo" placeholder="Grupo" value={o.group} maxLength={40} onChange={(e) => update({ group: e.target.value })}
                        className="h-11 min-w-0 rounded-xl border border-gray-450 bg-white px-3 focus:border-black-800 focus:outline-none" />
                      <input aria-label="Opção" placeholder="Opção" value={o.name} maxLength={40} onChange={(e) => update({ name: e.target.value })}
                        className="h-11 min-w-0 rounded-xl border border-gray-450 bg-white px-3 focus:border-black-800 focus:outline-none" />
                      <div className="flex h-11 items-center gap-1 rounded-xl border border-gray-450 bg-white px-2 focus-within:border-black-800">
                        <span className="text-xs text-gray-700">+R$</span>
                        <input aria-label="Acréscimo" inputMode="decimal" placeholder="0,00" value={o.delta} onChange={(e) => update({ delta: e.target.value.replace(/[^\d,.]/g, "") })}
                          className="w-full bg-transparent text-right text-sm font-semibold focus:outline-none" />
                      </div>
                      <button type="button" onClick={() => set("options", draft.options.filter((x) => x.key !== o.key))} aria-label={`Remover opção ${o.name}`}
                        className="rounded-lg p-2 text-gray-700 hover:bg-gray-200">
                        <XIcon className="size-5" />
                      </button>
                    </div>
                    {error && <p className="text-sm text-support-red">{error}</p>}
                  </li>
                );
              })}
            </ul>
            <Button type="button" variant="secondary" className="self-start"
              onClick={() => set("options", [...draft.options, { key: nextKey(), group: lastGroup, name: "", delta: "" }])}>
              <PlusIcon className="size-4" /> Adicionar opção
            </Button>
          </section>

          {!isNew && (
            <p className="text-sm text-gray-700">
              Mudanças de preço ficam na <Link href="/auditoria?acao=price_changed" className="font-semibold underline">auditoria</Link>.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-400 p-5">
          <Button type="button" variant="secondary" onClick={discard} disabled={!isNew && !dirty}>Descartar</Button>
          <Button type="submit" loading={save.isPending} disabled={!dirty && !isNew}>
            {!save.isPending && <CheckIcon className="size-4" />} Salvar item
          </Button>
        </div>
      </form>
    </Card>
  );
}

function DestinationButton({ active, label, hint, onClick }: { active: boolean; label: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={active} onClick={onClick}
      className={cn("rounded-xl p-3 text-left ring-1 ring-inset ring-gray-450", active ? "bg-signal-100 ring-2 ring-black-800" : "bg-white hover:bg-gray-200")}>
      <span className="block font-semibold">{label}</span>
      <span className="block text-xs text-gray-700">{hint}</span>
    </button>
  );
}
