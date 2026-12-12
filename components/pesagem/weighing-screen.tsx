"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { CancelItemDialog, useCanCancelItems } from "@/components/caixa/cancel-item-dialog";
import { cashKeys } from "@/components/caixa/shared";
import { menuKeys } from "@/components/cardapio/menu-screen";
import { Card, PageHeader } from "@/components/gestao/app-shell";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { OrderItem, Tab, Weighing } from "@/lib/api/types/floor";
import { Permissions } from "@/lib/api/types/session";
import { formatMoney, formatTime } from "@/lib/money";
import { EstablishmentService } from "@/lib/services/EstablishmentService";
import { FloorService } from "@/lib/services/FloorService";
import { MenuService } from "@/lib/services/MenuService";
import { pollInterval, useOperationHub } from "@/lib/realtime/useOperationHub";
import { DEVICE_HOME_KEY } from "@/lib/session/home";
import { cn } from "@/lib/utils";

/** A API aceita de 1 g a 20 kg por pesagem; comandas de até 5 dígitos. */
const MAX_WEIGHT_GRAMS = 20_000;
const MAX_COMANDA_DIGITS = 5;
/** Prato acima disso é raro: só avisa para conferir. */
const HIGH_WEIGHT_GRAMS = 2000;
/** Prefixo das listas antigas, guardadas no navegador (antes da lista vir da API). São apagadas ao abrir a tela. */
const LEGACY_RECENT_PREFIX = "jx_recent_weighings";

export const kg = (grams: number) => (grams / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

const comandaKey = (number: number) => ["floor", "comanda", number] as const;
const weighingKeys = { recent: ["floor", "weighings"] as const };

function clearLegacyRecent() {
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(LEGACY_RECENT_PREFIX)) window.localStorage.removeItem(key);
    }
  } catch {
    // Sem armazenamento: não há o que limpar.
  }
}

/** A pesagem recém-lançada no formato da lista, para aparecer na hora (a busca da API confirma em seguida). */
function toWeighing(tab: Tab, item: OrderItem): Weighing {
  return {
    itemId: item.id,
    tabId: tab.id,
    comandaNumber: tab.comandaNumber,
    productName: item.productName,
    netWeightGrams: item.netWeightGrams ?? 0,
    totalCents: item.totalCents,
    status: item.status,
    createdAt: item.createdAt,
    createdBy: item.createdBy,
    createdByName: item.createdByName,
    canceledAt: null,
  };
}

/**
 * Pesagem no balcão (PS-01 a PS-08), para o tablet ao lado da balança. O cliente mostra a comanda; o atendente digita
 * o número e o peso que a balança mostra (já sem o prato). O valor sai do preço do quilo do cardápio e serve para
 * conferir com o visor. Comanda livre abre a conta na hora. O caixa recebe o item em tempo real.
 * "Últimas pesagens" vem da API (dia operacional da casa, todos os aparelhos) e se atualiza pelo hub: pesagem em
 * outro tablet ou cancelamento no caixa aparecem sozinhos. Sem hub, busca a cada 5 s.
 */
export function WeighingScreen() {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const canCancel = useCanCancelItems();
  const settings = useQuery({ queryKey: cashKeys.settings, queryFn: () => EstablishmentService.settings(), staleTime: 60_000 });
  const menu = useQuery({ queryKey: menuKeys.all, queryFn: () => MenuService.get(true), staleTime: 60_000 });

  const [comanda, setComanda] = useState("");
  const [grams, setGrams] = useState(0);
  const [focus, setFocus] = useState<"comanda" | "weight">("comanda");
  const [done, setDone] = useState<string | null>(null);
  const [canceling, setCanceling] = useState<{ itemId: string; description: string } | null>(null);
  const [deviceHome, setDeviceHome] = useState(false);

  // Pesagem lançada ou cancelada em qualquer aparelho (ou no caixa): busca de novo a lista e a comanda aberta.
  const live = useOperationHub(true, (message) => {
    if (message.kind === "tab" || message.kind === "comandas") {
      queryClient.invalidateQueries({ queryKey: weighingKeys.recent });
      queryClient.invalidateQueries({ queryKey: ["floor", "comanda"] });
    }
  });
  const recent = useQuery({ queryKey: weighingKeys.recent, queryFn: () => FloorService.weighings(), refetchInterval: pollInterval(live) });

  useEffect(() => {
    clearLegacyRecent();
    try {
      setDeviceHome(window.localStorage.getItem(DEVICE_HOME_KEY) === "/pesagem");
    } catch {
      // Sem armazenamento: a opção fica desligada.
    }
  }, []);

  // Produto da pesagem: o padrão das configurações; sem ele, o primeiro vendido por quilo com preço.
  const product = useMemo(() => {
    const weighed = (menu.data?.categories ?? []).flatMap((c) => c.products).filter((p) => p.active && p.saleType === "weight" && p.pricePerKgCents);
    return weighed.find((p) => p.id === settings.data?.defaultWeightProductId) ?? weighed[0];
  }, [menu.data, settings.data]);

  const number = Number(comanda);
  // Mesmo arredondamento da API (meio centavo para cima), sem erro de ponto flutuante: gramas × preço é inteiro.
  const priceCents = product?.pricePerKgCents ? Math.round((grams * product.pricePerKgCents) / 1000) : 0;

  // Busca a comanda enquanto digita (com uma pausa para não buscar a cada dígito).
  const [lookup, setLookup] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(() => setLookup(number), 300);
    return () => window.clearTimeout(timer);
  }, [number]);
  const tab = useQuery({
    queryKey: comandaKey(lookup),
    queryFn: () => FloorService.tabByComanda(lookup),
    enabled: lookup > 0,
    retry: false,
    staleTime: 5_000,
    // Comanda aberta na tela: acompanha pesagens e cancelamentos feitos em outro lugar.
    refetchInterval: (query) => (query.state.data ? pollInterval(live) : false),
  });
  const lookupError = tab.error ? parseApiError(tab.error) : null;
  const isFree = !!lookupError?.hasCode("NoOpenTab");
  const notFound = !!lookupError?.hasCode("ComandaNotFound");
  const settled = lookup === number && number > 0 && !tab.isFetching;

  const launch = useMutation({
    mutationFn: () => FloorService.weighOnComanda(number, product!.id, grams),
    onSuccess: (result: Tab) => {
      const item = newestWeighing(result);
      if (item) {
        queryClient.setQueryData<{ items: Weighing[] }>(weighingKeys.recent, (current) => ({
          items: [toWeighing(result, item), ...(current?.items ?? []).filter((w) => w.itemId !== item.id)],
        }));
      }
      queryClient.invalidateQueries({ queryKey: weighingKeys.recent });
      setDone(`Comanda ${result.comandaNumber}: ${kg(grams)} kg · ${formatMoney(item?.totalCents ?? priceCents)} lançado.`);
      queryClient.setQueryData(comandaKey(result.comandaNumber), result);
      queryClient.invalidateQueries({ queryKey: cashKeys.openTabs });
      queryClient.setQueryData(cashKeys.tab(result.id), result);
      setComanda("");
      setGrams(0);
      setFocus("comanda");
    },
  });
  const launchError = launch.error ? parseApiError(launch.error) : null;

  const blockedByLookup = notFound || (isFree && !can(Permissions.TabsOpen));
  const ready = !!product && number > 0 && grams > 0 && settled && !blockedByLookup && !launch.isPending;

  function press(key: string) {
    setDone(null);
    launch.reset();
    if (focus === "comanda") {
      if (key === "back") setComanda((c) => c.slice(0, -1));
      else if (key === "clear") setComanda("");
      else setComanda((c) => (c.length >= MAX_COMANDA_DIGITS ? c : (c + key).replace(/^0+/, "")));
    } else {
      // Como no visor da balança: os dígitos entram pela direita (5, 4, 0 → 0,540).
      if (key === "back") setGrams((g) => Math.floor(g / 10));
      else if (key === "clear") setGrams(0);
      else setGrams((g) => (g * 10 + Number(key) > MAX_WEIGHT_GRAMS ? g : g * 10 + Number(key)));
    }
  }

  function advance() {
    if (focus === "comanda") {
      if (number > 0) setFocus("weight");
    } else if (ready) {
      launch.mutate();
    }
  }

  // Teclado físico: números, apagar, Enter avança/lança, Esc limpa o campo. Desliga com uma janela aberta.
  useEffect(() => {
    if (canceling) return;
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) return;
      if (/^\d$/.test(event.key)) press(event.key);
      else if (event.key === "Backspace") press("back");
      else if (event.key === "Escape") press("clear");
      else if (event.key === "Enter") {
        event.preventDefault();
        advance();
      } else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function onCanceled(result: Tab) {
    if (canceling?.itemId) {
      const canceledId = canceling.itemId;
      queryClient.setQueryData<{ items: Weighing[] }>(weighingKeys.recent, (current) =>
        current && { items: current.items.map((w) => (w.itemId === canceledId ? { ...w, status: "canceled" as const } : w)) },
      );
    }
    queryClient.invalidateQueries({ queryKey: weighingKeys.recent });
    queryClient.setQueryData(comandaKey(result.comandaNumber), result);
    queryClient.setQueryData(cashKeys.tab(result.id), result);
    queryClient.invalidateQueries({ queryKey: cashKeys.openTabs });
    setCanceling(null);
    setDone(`Lançamento cancelado na comanda ${result.comandaNumber}.`);
  }

  function toggleDeviceHome(on: boolean) {
    setDeviceHome(on);
    try {
      if (on) window.localStorage.setItem(DEVICE_HOME_KEY, "/pesagem");
      else window.localStorage.removeItem(DEVICE_HOME_KEY);
    } catch {
      // Sem armazenamento: vale só agora.
    }
  }

  const comandaWeighings = (tab.data?.items ?? []).filter((i) => i.saleType === "weight" && i.status !== "canceled");

  return (
    <>
      <PageHeader title="Pesagem" description="O cliente mostra a comanda: digite o número e o peso que aparece na balança." />

      {(menu.isSuccess && settings.isSuccess && !product) && (
        <Notice tone="warning" className="mb-6">
          Nenhum produto vendido por quilo com preço. Cadastre o preço do quilo em Configurações › Salão.
        </Notice>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
        <Card className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Display
              label="Comanda"
              value={comanda || "—"}
              active={focus === "comanda"}
              onClick={() => setFocus("comanda")}
            />
            <Display
              label="Peso na balança (kg)"
              value={kg(grams)}
              muted={grams === 0}
              active={focus === "weight"}
              onClick={() => setFocus("weight")}
            />
          </div>

          <ComandaStatus number={number} settled={settled} tab={tab.data} isFree={isFree} canOpen={can(Permissions.TabsOpen)} error={isFree ? null : lookupError?.firstMessage() ?? null} />

          <Keypad onPress={press} onNext={advance} nextLabel={focus === "comanda" ? "Próximo: peso" : "Lançar"} nextDisabled={focus === "comanda" ? number <= 0 : !ready} />

          <div className="flex flex-col gap-1 rounded-2xl bg-gray-200 px-5 py-4" aria-live="polite">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-semibold">Valor</span>
              <span className="font-display text-4xl tabular-nums sm:text-5xl">{formatMoney(priceCents)}</span>
            </div>
            <p className="text-sm text-gray-700">
              {product?.pricePerKgCents ? `${product.name} · ${formatMoney(product.pricePerKgCents)} o quilo. Confira se bate com o visor da balança.` : "Carregando o preço do quilo…"}
            </p>
          </div>

          {grams > HIGH_WEIGHT_GRAMS && <Notice tone="warning">Peso acima de {kg(HIGH_WEIGHT_GRAMS)} kg: confira na balança antes de lançar.</Notice>}
          {launchError && <Notice tone="error">{launchError.firstMessage()}</Notice>}
          {done && (
            <div role="status" className="flex items-center gap-2 rounded-xl bg-support-green/10 px-4 py-3 font-semibold text-support-green">
              <CheckIcon className="size-5 shrink-0" /> {done}
            </div>
          )}

          <Button size="lg" className="h-16 text-lg" onClick={() => launch.mutate()} loading={launch.isPending} disabled={!ready}>
            {!launch.isPending && <CheckIcon className="size-5" />}
            {number > 0 && grams > 0 ? `Lançar ${formatMoney(priceCents)} na comanda ${number}` : "Lançar pesagem"}
          </Button>
        </Card>

        <div className="flex flex-col gap-6">
          {settled && tab.data && (
            <Card className="flex flex-col gap-3">
              <h2 className="font-display text-xl">Pesagens na comanda {tab.data.comandaNumber}</h2>
              {comandaWeighings.length === 0 && <p className="text-sm text-gray-700">Nenhuma pesagem nesta comanda ainda.</p>}
              <ul className="flex flex-col divide-y divide-gray-400">
                {comandaWeighings.map((item) => (
                  <WeighingRow
                    key={item.id}
                    time={formatTime(item.createdAt)}
                    title={`${kg(item.netWeightGrams ?? 0)} kg`}
                    detail={item.createdByName ?? undefined}
                    totalCents={item.totalCents}
                    onCancel={canCancel ? () => setCanceling({ itemId: item.id, description: describe(tab.data!.comandaNumber, item.netWeightGrams ?? 0, item.totalCents) }) : undefined}
                  />
                ))}
              </ul>
            </Card>
          )}

          <Card className="flex flex-col gap-3">
            <div>
              <h2 className="font-display text-xl">Últimas pesagens</h2>
              <p className="text-sm text-gray-700">Lançadas hoje na casa, em todos os aparelhos.</p>
            </div>
            {recent.isPending && <p className="text-sm text-gray-700" role="status">Carregando…</p>}
            {recent.isError && !recent.data && <Notice tone="error">{parseApiError(recent.error).firstMessage()}</Notice>}
            {recent.data?.items.length === 0 && <p className="text-sm text-gray-700">Nenhuma ainda.</p>}
            <ul className="flex flex-col divide-y divide-gray-400">
              {(recent.data?.items ?? []).map((w) => {
                const canceled = w.status === "canceled";
                return (
                  <WeighingRow
                    key={w.itemId}
                    time={formatTime(w.createdAt)}
                    title={`Comanda ${w.comandaNumber} · ${kg(w.netWeightGrams)} kg`}
                    detail={w.createdByName ?? undefined}
                    totalCents={w.totalCents}
                    canceled={canceled}
                    onCancel={canCancel && !canceled ? () => setCanceling({ itemId: w.itemId, description: describe(w.comandaNumber, w.netWeightGrams, w.totalCents) }) : undefined}
                  />
                );
              })}
            </ul>
          </Card>

          <label className="flex items-start gap-3 rounded-2xl bg-white p-4 text-sm ring-1 ring-inset ring-gray-500">
            <input type="checkbox" checked={deviceHome} onChange={(e) => toggleDeviceHome(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-black-800" />
            <span>
              <span className="block font-semibold">Abrir este aparelho direto na Pesagem</span>
              <span className="text-gray-700">Para o tablet que fica ao lado da balança: depois do PIN, cai nesta tela.</span>
            </span>
          </label>
        </div>
      </div>

      {canceling && (
        <CancelItemDialog
          itemId={canceling.itemId}
          description={canceling.description}
          onClose={() => setCanceling(null)}
          onDone={onCanceled}
        />
      )}
    </>
  );
}

const describe = (comanda: number, grams: number, totalCents: number) => `Comanda ${comanda} · ${kg(grams)} kg · ${formatMoney(totalCents)}`;

/** A pesagem que acabou de entrar: o item por quilo mais recente da conta devolvida. */
function newestWeighing(tab: Tab): OrderItem | undefined {
  return tab.items
    .filter((i) => i.saleType === "weight" && i.status !== "canceled")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

function Display({ label, value, active, muted, onClick }: { label: string; value: string; active: boolean; muted?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex flex-col items-start gap-1 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-inset ring-gray-450",
        active && "bg-signal-100 ring-2 ring-black-800",
      )}
    >
      <span className="text-sm font-semibold text-gray-700">{label}</span>
      <span className={cn("font-display text-4xl tabular-nums sm:text-5xl", muted && "text-gray-600")}>{value}</span>
    </button>
  );
}

function ComandaStatus({ number, settled, tab, isFree, canOpen, error }: {
  number: number;
  settled: boolean;
  tab: Tab | undefined;
  isFree: boolean;
  canOpen: boolean;
  error: string | null;
}) {
  if (number <= 0) return <p className="text-sm text-gray-700">Digite o número da comanda que o cliente mostrou.</p>;
  if (!settled) return <p className="text-sm text-gray-700" role="status">Buscando a comanda {number}…</p>;
  if (tab) {
    const items = tab.items.filter((i) => i.status !== "canceled").length;
    return (
      <Notice tone="info">
        Comanda {tab.comandaNumber} aberta · {items} {items === 1 ? "item" : "itens"} · {formatMoney(tab.remainingCents)}
        {tab.status === "closing_requested" && " · pediu a conta"}
      </Notice>
    );
  }
  if (isFree) {
    return canOpen
      ? <Notice tone="success">Comanda {number} livre: a conta abre com esta pesagem.</Notice>
      : <Notice tone="warning">Comanda {number} livre, e você não pode abrir conta. Chame o caixa.</Notice>;
  }
  return error ? <Notice tone="error">{error}</Notice> : null;
}

function Keypad({ onPress, onNext, nextLabel, nextDisabled }: { onPress: (key: string) => void; onNext: () => void; nextLabel: string; nextDisabled: boolean }) {
  const key = "flex h-16 items-center justify-center rounded-xl bg-white font-display text-3xl ring-1 ring-inset ring-gray-450 hover:bg-gray-200 active:bg-gray-400";
  return (
    <div className="grid grid-cols-3 gap-2" aria-label="Teclado numérico">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
        <button key={d} type="button" className={key} onClick={() => onPress(d)}>{d}</button>
      ))}
      <button type="button" className={cn(key, "font-sans text-base font-semibold")} onClick={() => onPress("clear")}>Limpar</button>
      <button type="button" className={key} onClick={() => onPress("0")}>0</button>
      <button type="button" className={cn(key, "font-sans text-2xl")} onClick={() => onPress("back")} aria-label="Apagar">⌫</button>
      <button type="button" onClick={onNext} disabled={nextDisabled}
        className="col-span-3 h-14 rounded-xl bg-black-800 font-semibold text-white hover:bg-black-700 disabled:bg-gray-600">
        {nextLabel}
      </button>
    </div>
  );
}

function WeighingRow({ time, title, detail, totalCents, canceled, onCancel }: {
  time: string;
  title: string;
  detail?: string;
  totalCents: number;
  canceled?: boolean;
  onCancel?: () => void;
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="w-12 shrink-0 text-sm text-gray-700 tabular-nums">{time}</span>
      <span className={cn("min-w-0 flex-1", canceled && "text-gray-600 line-through")}>
        <span className="block truncate font-semibold">{title}</span>
        {detail && <span className="block truncate text-xs text-gray-700">{detail}</span>}
      </span>
      <span className={cn("shrink-0 font-semibold tabular-nums", canceled && "text-gray-600 line-through")}>{formatMoney(totalCents)}</span>
      {canceled ? (
        <span className="w-20 shrink-0 text-right text-xs font-semibold text-support-red">Cancelada</span>
      ) : onCancel ? (
        <button type="button" onClick={onCancel} className="h-10 w-20 shrink-0 rounded-lg text-sm font-semibold text-support-tomato ring-1 ring-inset ring-gray-450 hover:bg-support-red/10">
          Cancelar
        </button>
      ) : null}
    </li>
  );
}
