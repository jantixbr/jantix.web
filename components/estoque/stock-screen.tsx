"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useMemo, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { Dialog, SelectField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { BoxIcon, PencilIcon, PlusIcon, SearchIcon, SkewerIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { Permissions } from "@/lib/api/types/session";
import { GROUP_LABELS, MOVEMENT_LABELS, StockGroup, StockItem, StockUnit, UNIT_LABELS, WHERE_LABELS, WhereToBuy } from "@/lib/api/types/stock";
import { formatMoney, formatWhen } from "@/lib/money";
import { formatQty, parseQty, qtyInput } from "@/lib/quantity";
import { StockService } from "@/lib/services/StockService";
import { cn } from "@/lib/utils";

import { Kpi, LevelBar, QtyField, StockStatus, stockKeys, useStockItems } from "./shared";

/**
 * Estoque (ES-10 a ES-16): indicadores, tabela com nível e situação (abaixo do mínimo primeiro),
 * últimas movimentações de todos os itens, ajuste com motivo e cadastro de insumo (com a origem do feito na casa).
 */
export function StockScreen() {
  const { can } = useSession();
  const items = useStockItems();
  const summary = useQuery({ queryKey: stockKeys.summary, queryFn: () => StockService.summary() });
  const movements = useQuery({ queryKey: stockKeys.movements, queryFn: () => StockService.movements(30) });
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<StockItem | "new" | null>(null);
  const [adjusting, setAdjusting] = useState<StockItem | null>(null);

  const all = useMemo(() => items.data?.items ?? [], [items.data]);
  const byId = useMemo(() => new Map(all.map((i) => [i.id, i])), [all]);
  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return all
      .filter((i) => !term || i.name.toLocaleLowerCase("pt-BR").includes(term))
      .sort((a, b) => Number(b.low) - Number(a.low) || a.name.localeCompare(b.name, "pt-BR"));
  }, [all, search]);

  const canManage = can(Permissions.StockManage);
  const canMove = canManage || can(Permissions.StockMove);
  const canBuy = can(Permissions.PurchasingManage);

  return (
    <>
      <PageHeader
        title="Estoque"
        description="O que sai sozinho pelas receitas do cardápio e o que entra nas compras."
        actions={
          <div className="flex gap-3">
            {canMove && (
              <Link href="/estoque/producao" className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
                <SkewerIcon className="size-5" /> Produção
              </Link>
            )}
            {canBuy && (
              <Link href="/estoque/entrada" className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
                <BoxIcon className="size-5" /> Entrada de mercadoria
              </Link>
            )}
            {canManage && (
              <Button size="lg" className="whitespace-nowrap" onClick={() => setEditing("new")}>
                <PlusIcon className="size-5" /> Novo item
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label="Itens cadastrados" value={summary.data ? String(summary.data.items) : "…"} hint={summary.data ? `${formatMoney(summary.data.stockValueCents)} em estoque pelo custo médio` : undefined} />
        <Kpi label="Abaixo do mínimo" value={summary.data ? String(summary.data.low) : "…"} tone={summary.data?.low ? "danger" : "default"} hint={summary.data?.low ? "Já estão na lista de compras" : "Tudo em ordem"} />
        <Kpi label="Baixas do dia" value={summary.data ? String(summary.data.outToday) : "…"} hint={summary.data?.lossTodayCents ? `Perdas: ${formatMoney(summary.data.lossTodayCents)}` : "Vendas, consumo e perdas de hoje"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
            <h2 className="font-display text-xl">Produtos e insumos</h2>
            <label className="flex h-11 w-full items-center sm:w-64 gap-2 rounded-xl border border-gray-450 bg-white px-3 focus-within:border-black-800">
              <SearchIcon className="size-4 text-gray-700" />
              <span className="sr-only">Buscar item</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar item" className="w-full bg-transparent focus:outline-none" />
            </label>
          </div>
          {items.error && <Notice tone="error" className="mx-5 mb-5">{parseApiError(items.error).firstMessage()}</Notice>}
          <div className="overflow-x-auto"><table className="w-full text-sm min-w-[36rem]">
            <thead>
              <tr className="border-y border-gray-400 text-left text-xs uppercase tracking-wide text-gray-700">
                <th className="px-5 py-3 font-semibold">Item</th>
                <th className="py-3 font-semibold">Categoria</th>
                <th className="py-3 text-right font-semibold">Tem</th>
                <th className="py-3 pl-4 text-right font-semibold">Mínimo</th>
                <th className="py-3 pl-6 font-semibold">Nível</th>
                <th className="py-3 font-semibold">Situação</th>
                <th className="px-5 py-3 text-right font-semibold"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {items.isLoading && (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-700">Carregando…</td></tr>
              )}
              {!items.isLoading && visible.length === 0 && (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-700">{search ? "Nada com esse nome." : "Nenhum item cadastrado."}</td></tr>
              )}
              {visible.map((item) => {
                const source = item.sourceItemId ? byId.get(item.sourceItemId) : undefined;
                return (
                  <tr key={item.id} className="border-b border-gray-400 last:border-0">
                    <td className="px-5 py-3">
                      <p className="font-semibold">{item.name}</p>
                      {source && item.sourceQuantity && (
                        <p className="text-xs text-gray-700">Feito na casa · {formatQty(item.sourceQuantity, source.unit)} de {source.name} cada</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 text-gray-700">{GROUP_LABELS[item.group]}</td>
                    <td className={cn("whitespace-nowrap py-3 text-right font-semibold tabular-nums", item.low && "text-support-red")}>{formatQty(item.currentQuantity, item.unit)}</td>
                    <td className="whitespace-nowrap py-3 pl-4 text-right tabular-nums text-gray-700">{formatQty(item.minQuantity, item.unit)}</td>
                    <td className="py-3 pl-6"><LevelBar current={item.currentQuantity} min={item.minQuantity} par={item.parQuantity} /></td>
                    <td className="py-3"><StockStatus low={item.low} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        {canBuy && (
                          <Link href={`/estoque/entrada?item=${item.id}`} className="rounded-lg px-2.5 py-1.5 text-sm font-semibold hover:bg-gray-200">Entrada</Link>
                        )}
                        {canMove && (
                          <button type="button" onClick={() => setAdjusting(item)} className="rounded-lg px-2.5 py-1.5 text-sm font-semibold hover:bg-gray-200">Ajustar</button>
                        )}
                        {canManage && (
                          <button type="button" onClick={() => setEditing(item)} aria-label={`Editar ${item.name}`} className="rounded-lg p-1.5 text-gray-700 hover:bg-gray-200">
                            <PencilIcon className="size-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="bg-gray-200 ring-0">
            <h2 className="font-display text-lg">Como a baixa funciona</h2>
            <p className="mt-2 text-sm text-gray-700">
              Cada venda tira do estoque o que está na receita do item do cardápio (ex.: 1 espetinho de alcatra). As compras somam e
              atualizam o custo médio. O espetinho montado na casa entra pela Produção e, quando acaba, a lista de compras pede a carne.
            </p>
            {can(Permissions.MenuManage) && (
              <Link href="/cardapio" className="mt-3 inline-flex text-sm font-semibold underline">Ver as receitas do cardápio</Link>
            )}
          </Card>
          <Card className="p-0">
            <h2 className="p-5 pb-3 font-display text-xl">Últimas movimentações</h2>
            {movements.error && <Notice tone="error" className="mx-5 mb-5">{parseApiError(movements.error).firstMessage()}</Notice>}
            <ul className="max-h-[560px] overflow-y-auto">
              {(movements.data?.items ?? []).map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 border-t border-gray-400 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.itemName}</p>
                    <p className="text-xs text-gray-700">
                      {MOVEMENT_LABELS[m.type]} · {formatWhen(m.createdAt)}
                      {m.staffName && ` · ${m.staffName}`}
                    </p>
                    {m.reason && <p className="text-xs text-gray-700">“{m.reason}”</p>}
                  </div>
                  <span className={cn("shrink-0 font-semibold tabular-nums", m.quantity < 0 ? "text-support-red" : "text-support-green")}>
                    {m.quantity > 0 ? "+" : "−"}{formatQty(Math.abs(m.quantity), m.unit)}
                  </span>
                </li>
              ))}
              {movements.data?.items.length === 0 && <li className="border-t border-gray-400 px-5 py-6 text-sm text-gray-700">Nada lançado ainda.</li>}
            </ul>
          </Card>
        </div>
      </div>

      {editing && <ItemDialog item={editing === "new" ? null : editing} items={all} onClose={() => setEditing(null)} />}
      {adjusting && <AdjustDialog item={adjusting} canManage={canManage} onClose={() => setAdjusting(null)} />}
    </>
  );
}

type AdjustKind = "loss" | "consumption" | "count";

/** ES-15: perda, consumo da cozinha ou contagem, sempre com motivo (registrado, RG-21). */
function AdjustDialog({ item, canManage, onClose }: { item: StockItem; canManage: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<AdjustKind>("loss");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");

  const save = useMutation({
    mutationFn: async (): Promise<unknown> => {
      const value = parseQty(quantity) ?? 0;
      return kind === "count"
        ? StockService.count([{ stockItemId: item.id, countedQuantity: value }], reason.trim())
        : StockService.move(item.id, kind, value, reason.trim());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock"] });
      onClose();
    },
  });

  const value = parseQty(quantity);
  const kinds: { key: AdjustKind; label: string; hint: string }[] = [
    { key: "loss", label: "Perda", hint: "Estragou, caiu, venceu." },
    { key: "consumption", label: "Consumo", hint: "Usado pela cozinha ou pela equipe." },
    ...(canManage ? [{ key: "count" as const, label: "Contagem", hint: "Quanto tem de fato: o sistema ajusta a diferença." }] : []),
  ];

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Dialog title={`Ajustar ${item.name}`} description={`Tem ${formatQty(item.currentQuantity, item.unit)} no sistema.`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Tipo de ajuste" className="grid gap-2 sm:grid-cols-3">
          {kinds.map((k) => (
            <button
              key={k.key}
              type="button"
              role="radio"
              aria-checked={kind === k.key}
              onClick={() => setKind(k.key)}
              className={cn("h-11 rounded-xl font-semibold ring-1 ring-inset ring-gray-450", kind === k.key ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200")}
            >
              {k.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-gray-700">{kinds.find((k) => k.key === kind)?.hint}</p>
        <QtyField id="adj-qty" label={kind === "count" ? "Quantidade contada" : "Quantidade"} value={quantity} onChange={setQuantity} unit={UNIT_LABELS[item.unit]} autoFocus />
        <Field label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder={kind === "count" ? "Contagem de domingo" : "Ex.: caiu no chão"} />
        {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={save.isPending} disabled={value === null || value < 0 || (kind !== "count" && value === 0) || !reason.trim()}>
            Registrar
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** ES-16 e ES-33: cadastro do insumo. "Feito na casa" liga o item à matéria-prima, para a lista pedir a carne. */
function ItemDialog({ item, items, onClose }: { item: StockItem | null; items: StockItem[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(item?.name ?? "");
  const [group, setGroup] = useState<StockGroup>(item?.group ?? "grocery");
  const [unit, setUnit] = useState<StockUnit>(item?.unit ?? "un");
  const [min, setMin] = useState(item ? qtyInput(item.minQuantity) : "");
  const [par, setPar] = useState(item ? qtyInput(item.parQuantity) : "");
  const [where, setWhere] = useState<WhereToBuy | "">(item?.whereToBuy ?? "");
  const [initial, setInitial] = useState("");
  const [homemade, setHomemade] = useState(!!item?.sourceItemId);
  const [sourceId, setSourceId] = useState(item?.sourceItemId ?? "");
  const [perUnit, setPerUnit] = useState(item?.sourceQuantity ? qtyInput(item.sourceQuantity) : "");

  const sources = items.filter((i) => i.id !== item?.id && !i.sourceItemId && i.active);
  const source = sources.find((s) => s.id === sourceId);

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        group,
        minQuantity: parseQty(min) ?? 0,
        parQuantity: parseQty(par) ?? 0,
        whereToBuy: where || null,
        ...(homemade && sourceId
          ? { sourceItemId: sourceId, sourceQuantity: parseQty(perUnit) ?? 0 }
          : item?.sourceItemId ? { sourceQuantity: 0 } : {}),
      };
      return item
        ? StockService.updateItem(item.id, payload)
        : StockService.createItem({ ...payload, unit, initialQuantity: parseQty(initial) ?? 0 });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock"] });
      queryClient.invalidateQueries({ queryKey: stockKeys.list });
      onClose();
    },
  });

  const error = save.error ? parseApiError(save.error) : null;
  const fields = error?.fieldErrors() ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Dialog title={item ? `Editar ${item.name}` : "Novo item de estoque"} onClose={onClose} className="max-w-xl">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} error={fields.name} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Categoria" value={group} onChange={(v) => setGroup(v as StockGroup)}>
            {(Object.keys(GROUP_LABELS) as StockGroup[]).map((g) => <option key={g} value={g}>{GROUP_LABELS[g]}</option>)}
          </SelectField>
          <SelectField label="Unidade" value={unit} onChange={(v) => setUnit(v as StockUnit)} disabled={!!item}>
            <option value="un">Unidade (un)</option>
            <option value="kg">Quilo (kg)</option>
            <option value="l">Litro (L)</option>
          </SelectField>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <QtyField id="it-min" label="Estoque mínimo" value={min} onChange={setMin} unit={UNIT_LABELS[unit]} hint="Abaixo disso, entra na lista." />
          <QtyField id="it-par" label="Estoque ideal" value={par} onChange={setPar} unit={UNIT_LABELS[unit]} hint="A lista sugere voltar a este nível." />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Onde comprar" value={where} onChange={(v) => setWhere(v as WhereToBuy | "")}>
            <option value="">Não definido</option>
            {(Object.keys(WHERE_LABELS) as WhereToBuy[]).map((w) => <option key={w} value={w}>{WHERE_LABELS[w]}</option>)}
          </SelectField>
          {!item && <QtyField id="it-initial" label="Tem agora" value={initial} onChange={setInitial} unit={UNIT_LABELS[unit]} />}
        </div>

        <div className="rounded-xl bg-gray-200 p-4">
          <label className="flex items-center gap-3 font-semibold">
            <input type="checkbox" checked={homemade} onChange={(e) => setHomemade(e.target.checked)} className="size-5 accent-black-800" />
            Feito na casa (ex.: espetinho montado aqui)
          </label>
          {homemade && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <SelectField label="Feito com" value={sourceId} onChange={setSourceId}>
                <option value="">Escolha a matéria-prima</option>
                {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </SelectField>
              <QtyField
                id="it-per-unit"
                label={`Quanto vai em 1 ${UNIT_LABELS[unit]}`}
                value={perUnit}
                onChange={setPerUnit}
                unit={source ? UNIT_LABELS[source.unit] : undefined}
                hint={source?.unit === "kg" && parseQty(perUnit) ? `= ${formatQty(parseQty(perUnit)!, "kg")}` : "A lista de compras pede a matéria-prima."}
              />
            </div>
          )}
          {fields.sourceItemId && <p className="mt-2 text-sm text-support-red">{fields.sourceItemId}</p>}
        </div>

        {error && Object.keys(fields).length === 0 && <Notice tone="error">{error.firstMessage()}</Notice>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={save.isPending} disabled={!name.trim() || (homemade && (!sourceId || !parseQty(perUnit)))}>
            {item ? "Salvar item" : "Cadastrar item"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
