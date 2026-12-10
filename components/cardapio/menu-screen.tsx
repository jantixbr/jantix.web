"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Toggle } from "@/components/caixa/shared";
import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { AlertIcon, ListIcon, PencilIcon, PlusIcon, SearchIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { Station } from "@/lib/api/types/floor";
import { MenuCategory, MenuProduct } from "@/lib/api/types/menu";
import { formatMoney } from "@/lib/money";
import { FloorService } from "@/lib/services/FloorService";
import { MenuService } from "@/lib/services/MenuService";
import { StockService } from "@/lib/services/StockService";
import { cn } from "@/lib/utils";

import { ItemEditor } from "./item-editor";

export const menuKeys = {
  all: ["menu", "all"] as const,
  stations: ["floor", "stations"] as const,
  stockItems: ["stock", "items"] as const,
};

/** Destino do item (RG-12): nome da estação; sem estação, "Direto". */
export function destinationLabel(stationId: string | null, stations: Station[]) {
  if (!stationId) return "Direto";
  return stations.find((s) => s.id === stationId)?.name ?? "Estação desativada";
}

export function priceLabel(p: Pick<MenuProduct, "saleType" | "priceCents" | "pricePerKgCents">) {
  if (p.saleType === "weight") return p.pricePerKgCents != null ? `${formatMoney(p.pricePerKgCents)}/kg` : "—";
  return p.priceCents != null ? formatMoney(p.priceCents) : "—";
}

/**
 * Cardápio (ES-01 a ES-09): lista com busca e filtro por categoria; ao lado, a edição do item
 * com destino, preço, "À venda", receita (o que sai do estoque, com custo e margem) e opções.
 * ?item=<id> abre um item direto (link da baixa automática no Estoque, ES-13).
 */
export function MenuScreen() {
  const params = useSearchParams();
  const menu = useQuery({ queryKey: menuKeys.all, queryFn: () => MenuService.get(true) });
  const stations = useQuery({ queryKey: menuKeys.stations, queryFn: () => FloorService.stations(), staleTime: 60_000 });
  const stock = useQuery({ queryKey: menuKeys.stockItems, queryFn: () => StockService.items() });

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | "all">("all");
  const [selected, setSelected] = useState<string | "new" | null>(params.get("item"));
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<string | "new" | null | undefined>(undefined);
  const [managingCategories, setManagingCategories] = useState(false);

  const categories = useMemo(() => menu.data?.categories ?? [], [menu.data]);
  const products = useMemo(() => categories.flatMap((c) => c.products), [categories]);
  const categoryName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const stationList = stations.data?.items ?? [];

  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return products
      .filter((p) => category === "all" || p.categoryId === category)
      .filter((p) => !term || p.name.toLocaleLowerCase("pt-BR").includes(term) || (p.code ?? "").toLocaleLowerCase("pt-BR").includes(term));
  }, [category, products, search]);

  const current = selected && selected !== "new" ? products.find((p) => p.id === selected) ?? null : null;

  // Trocar de item com alterações não salvas pede confirmação.
  function select(next: string | "new" | null) {
    if (next === selected) return;
    if (dirty) {
      setPending(next);
      return;
    }
    setSelected(next);
  }

  return (
    <>
      <PageHeader
        title="Cardápio"
        description="Preços, para onde vai cada pedido e o que sai do estoque a cada venda."
        actions={
          <div className="flex gap-3">
            <Button variant="secondary" size="lg" onClick={() => setManagingCategories(true)}>
              <ListIcon className="size-5" /> Categorias
            </Button>
            <Button size="lg" onClick={() => select("new")} disabled={categories.length === 0}>
              <PlusIcon className="size-5" /> Novo item
            </Button>
          </div>
        }
      />

      {menu.error && <Notice tone="error" className="mb-6">{parseApiError(menu.error).firstMessage()}</Notice>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_480px]">
        <Card className="p-0">
          <div className="flex flex-col gap-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="font-display text-xl">Itens</h2>
              <label className="flex h-11 w-full items-center sm:w-64 gap-2 rounded-xl border border-gray-450 bg-white px-3 focus-within:border-black-800">
                <SearchIcon className="size-4 text-gray-700" />
                <span className="sr-only">Buscar item</span>
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar item" className="w-full bg-transparent focus:outline-none" />
              </label>
            </div>
            <div role="radiogroup" aria-label="Categoria" className="flex flex-wrap gap-2">
              {[{ id: "all", name: "Todas", active: true }, ...categories].map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={category === c.id} onClick={() => setCategory(c.id)}
                  className={cn("h-9 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-gray-450",
                    category === c.id ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200",
                    !c.active && category !== c.id && "text-gray-700")}>
                  {c.name}{!c.active && " (oculta)"}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto"><table className="w-full text-sm min-w-[36rem]">
            <thead>
              <tr className="border-y border-gray-400 text-left text-xs uppercase tracking-wide text-gray-700">
                <th className="px-5 py-3 font-semibold">Item</th>
                <th className="py-3 font-semibold">Categoria</th>
                <th className="py-3 font-semibold">Destino</th>
                <th className="py-3 pr-5 text-right font-semibold">Preço</th>
              </tr>
            </thead>
            <tbody>
              {menu.isLoading && <tr><td colSpan={4} className="px-5 py-8 text-center text-gray-700">Carregando…</td></tr>}
              {!menu.isLoading && visible.length === 0 && (
                <tr><td colSpan={4} className="px-5 py-8 text-center text-gray-700">{search ? "Nada com esse nome." : "Nenhum item nesta categoria."}</td></tr>
              )}
              {visible.map((p) => (
                <tr key={p.id} className={cn("border-b border-gray-400 last:border-0", selected === p.id ? "bg-signal-100" : "hover:bg-gray-100")}>
                  <td className="px-5 py-3">
                    <button type="button" onClick={() => select(p.id)} className="flex items-center gap-2 text-left font-semibold underline-offset-2 hover:underline"
                      aria-current={selected === p.id || undefined}>
                      {p.name}
                      <PencilIcon className="size-3.5 text-gray-700" />
                    </button>
                    <p className="flex flex-wrap gap-x-2 text-xs text-gray-700">
                      {!p.active && <span className="font-bold text-support-red">Fora de venda</span>}
                      {p.recipe.length === 0 && <span>Sem receita</span>}
                      {p.options.length > 0 && <span>{p.options.length} {p.options.length === 1 ? "opção" : "opções"}</span>}
                      {p.lowStock && p.active && <span className="inline-flex items-center gap-1 font-semibold text-support-ambar"><AlertIcon className="size-3" /> Estoque baixo</span>}
                    </p>
                  </td>
                  <td className="py-3 pr-3 text-gray-700">{categoryName.get(p.categoryId)}</td>
                  <td className="py-3 pr-3">{destinationLabel(p.stationId, stationList)}</td>
                  <td className="whitespace-nowrap py-3 pr-5 text-right font-semibold tabular-nums">{priceLabel(p)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </Card>

        <div className={cn("xl:sticky xl:top-6", selected && "max-xl:fixed max-xl:inset-0 max-xl:z-50 max-xl:overflow-y-auto max-xl:bg-black-900/50 max-xl:p-3 max-xl:sm:p-8")}>
          {selected ? (
            <div className="mx-auto max-w-2xl">
            <ItemEditor
              key={selected === "new" ? `new-${category}` : selected}
              product={current}
              defaultCategoryId={category !== "all" ? category : categories.find((c) => c.active)?.id ?? categories[0]?.id ?? ""}
              categories={categories}
              stations={stationList}
              stockItems={stock.data?.items ?? []}
              onDirtyChange={setDirty}
              onClose={() => { setDirty(false); setSelected(null); }}
              onCreated={(id) => { setDirty(false); setSelected(id); }}
            />
            </div>
          ) : (
            <Card className="hidden flex-col gap-3 bg-gray-200 ring-0 xl:flex">
              <h2 className="font-display text-lg">Escolha um item para editar</h2>
              <p className="text-sm text-gray-700">
                Mudança de preço vale para os próximos pedidos; o que já foi lançado não muda. Cada mudança fica registrada na auditoria.
              </p>
              <p className="text-sm text-gray-700">
                A receita diz o que sai do estoque a cada venda. Com ela, a Jantix mostra o custo de cada item e a margem.
              </p>
            </Card>
          )}
        </div>
      </div>

      {pending !== undefined && (
        <Dialog title="Descartar as alterações?" description="O item aberto tem mudanças que ainda não foram salvas." onClose={() => setPending(undefined)}>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setPending(undefined)}>Continuar editando</Button>
            <Button variant="danger" onClick={() => { setDirty(false); setSelected(pending); setPending(undefined); }}>Descartar</Button>
          </div>
        </Dialog>
      )}

      {managingCategories && <CategoriesDialog categories={categories} onClose={() => setManagingCategories(false)} />}
    </>
  );
}

/** Categorias: criar, renomear e esconder do app sem apagar (os itens continuam no histórico). */
function CategoriesDialog({ categories, onClose }: { categories: MenuCategory[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setNames(Object.fromEntries(categories.map((c) => [c.id, c.name]))), [categories]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["menu"] });

  const create = useMutation({
    mutationFn: () => MenuService.createCategory(name.trim()),
    onSuccess: () => { setName(""); refresh(); },
    onError: (e) => setError(parseApiError(e).firstMessage()),
  });

  const update = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name?: string; active?: boolean } }) => MenuService.updateCategory(id, payload),
    onSuccess: refresh,
    onError: (e) => setError(parseApiError(e).firstMessage()),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length >= 2) create.mutate();
  }

  return (
    <Dialog title="Categorias" description="Categoria oculta some do app do garçom, mas os itens continuam guardados." onClose={onClose}>
      <div className="flex flex-col gap-4">
        {error && <Notice tone="error">{error}</Notice>}
        <ul className="flex flex-col gap-2">
          {categories.map((c) => {
            const changed = (names[c.id] ?? c.name).trim() !== c.name;
            return (
              <li key={c.id} className="flex items-center gap-3">
                <label className="sr-only" htmlFor={`cat-${c.id}`}>Nome da categoria</label>
                <input id={`cat-${c.id}`} value={names[c.id] ?? c.name} onChange={(e) => setNames((n) => ({ ...n, [c.id]: e.target.value }))}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-gray-450 bg-white px-3 focus:border-black-800 focus:outline-none" />
                {changed && (
                  <Button size="md" variant="secondary" loading={update.isPending} disabled={(names[c.id] ?? "").trim().length < 2}
                    onClick={() => update.mutate({ id: c.id, payload: { name: names[c.id].trim() } })}>Salvar</Button>
                )}
                <span className="w-16 text-right text-xs font-semibold text-gray-700">{c.active ? "No app" : "Oculta"}</span>
                <Toggle checked={c.active} label={`${c.name} no app`} onChange={(active) => update.mutate({ id: c.id, payload: { active } })} />
              </li>
            );
          })}
        </ul>
        <form onSubmit={submit} className="flex items-end gap-3 border-t border-gray-400 pt-4">
          <div className="flex-1"><Field label="Nova categoria" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Sobremesas" maxLength={60} /></div>
          <Button type="submit" size="lg" loading={create.isPending} disabled={name.trim().length < 2}>
            <PlusIcon className="size-5" /> Criar
          </Button>
        </form>
      </div>
    </Dialog>
  );
}
