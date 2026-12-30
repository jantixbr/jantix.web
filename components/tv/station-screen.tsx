"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

import { Logo } from "@/components/logo";
import { CheckIcon, ClockIcon } from "@/components/ui/icons";
import { parseApiError } from "@/lib/api/parseApiError";
import { ItemStatus, QueueItem, StationQueue } from "@/lib/api/types/floor";
import { pollInterval, useOperationHub } from "@/lib/realtime/useOperationHub";
import { FloorService } from "@/lib/services/FloorService";
import { clock, minutesSince, quantity, useNow, waitLabel } from "@/lib/time";
import { cn } from "@/lib/utils";

import { TvStatus } from "./tv-status";

/** Um card por pedido (TV-02): itens do pedido nesta estação, mais antigo primeiro (TV-03). */
type OrderCard = {
  orderId: string;
  comandaNumber: number;
  status: ItemStatus;
  createdAt: string;
  items: QueueItem[];
  notes: string[];
};

/** O card fica no status mais atrasado dos itens: um item na fila segura o pedido na fila. */
const STATUS_ORDER: ItemStatus[] = ["pending", "preparing", "ready"];

function toCards(items: QueueItem[]): OrderCard[] {
  const byOrder = new Map<string, OrderCard>();

  for (const item of items) {
    const card = byOrder.get(item.orderId) ?? {
      orderId: item.orderId,
      comandaNumber: item.comandaNumber,
      status: item.status,
      createdAt: item.createdAt,
      items: [],
      notes: [],
    };

    card.items.push(item);
    if (STATUS_ORDER.indexOf(item.status) < STATUS_ORDER.indexOf(card.status)) {
      card.status = item.status;
    }
    if (item.createdAt < card.createdAt) {
      card.createdAt = item.createdAt;
    }
    byOrder.set(item.orderId, card);
  }

  // Observações destacadas (TV-02): com mais de um item, diz de qual é ("Coração: bem passado").
  for (const card of byOrder.values()) {
    for (const item of card.items) {
      const note = [item.options, item.notes].filter(Boolean).join(" · ");
      if (note) {
        card.notes.push(card.items.length > 1 ? `${item.productName}: ${note}` : note);
      }
    }
  }

  return [...byOrder.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

type Delay = "normal" | "warn" | "late";

function delayOf(minutes: number, queue: StationQueue): Delay {
  if (minutes >= queue.lateMinutes) return "late";
  if (minutes >= queue.warnMinutes) return "warn";
  return "normal";
}

/**
 * Tela da estação. Churrasqueira (grill): cards por pedido em "Colocar na brasa" (Iniciar) e "Na brasa" (Pronto) (TV-01 a TV-08).
 * Cozinha e outras: três colunas Na fila → Preparando → Pronto (TV-10 a TV-12).
 */
export function StationScreen({ stationId }: { stationId: string }) {
  const queryClient = useQueryClient();
  const now = useNow();
  const key = useMemo(() => ["tv", "queue", stationId] as const, [stationId]);

  const refetch = useCallback(() => queryClient.invalidateQueries({ queryKey: key }), [key, queryClient]);
  const live = useOperationHub(true, (message) => {
    if (message.kind === "station" || message.kind === "comandas" || message.kind === "tab") refetch();
  }, stationId);

  const query = useQuery({
    queryKey: key,
    // A cozinha precisa dos prontos para a coluna "Pronto"; a churrasqueira não mostra.
    queryFn: async () => {
      const first = await FloorService.queue(stationId, true);
      return first.stationKind === "grill" ? { ...first, items: first.items.filter((i) => i.status !== "ready") } : first;
    },
    refetchInterval: pollInterval(live),
    refetchIntervalInBackground: true,
  });

  const move = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: ItemStatus }) => FloorService.setOrderStatus(orderId, status, stationId),
    // Some da tela na hora; se der erro, a próxima busca devolve o card.
    onMutate: async ({ orderId, status }) => {
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<StationQueue>(key, (old) => {
        if (!old) return old;
        const isGrill = old.stationKind === "grill";
        const items = old.items
          .filter((i) => !(i.orderId === orderId && (status === "delivered" || (isGrill && status === "ready"))))
          .map((i) => (i.orderId === orderId ? { ...i, status } : i));
        return { ...old, items };
      });
    },
    onSettled: () => refetch(),
  });

  const data = query.data;
  const cards = useMemo(() => (data ? toCards(data.items) : []), [data]);
  const error = query.error ? parseApiError(query.error) : move.error ? parseApiError(move.error) : null;

  if (!data) {
    return <TvStatus dark loading={query.isLoading} message={error?.firstMessage("Não foi possível carregar a fila.")} />;
  }

  const header = (subtitle: React.ReactNode) => (
    <header className="flex flex-wrap items-center justify-between gap-6">
      <div className="flex items-center gap-6">
        <Logo variant="dark" className="h-11 w-auto" />
        <h1 className="font-display text-5xl text-white">{data.stationName}</h1>
      </div>
      <div className="flex items-center gap-6 whitespace-nowrap text-2xl text-gray-550">
        {!live && <span className="rounded-full bg-black-700 px-3 py-1 text-base text-gray-550">Atualizando a cada 5 s</span>}
        {error && <span className="text-base text-tv-late">{error.firstMessage()}</span>}
        <span>{subtitle}</span>
        <span className="font-display text-5xl text-white">{clock(now)}</span>
      </div>
    </header>
  );

  if (data.stationKind === "grill") {
    const waiting = cards.filter((c) => c.status === "pending");
    const onGrill = cards.filter((c) => c.status === "preparing");
    const waitingComandas = new Set(waiting.map((c) => c.comandaNumber)).size;
    const areas: { title: string; dot: string; text: string; cards: OrderCard[]; empty: string; action: { label: string; tone: "neutral" | "success"; next: ItemStatus } }[] = [
      { title: "Colocar na brasa", dot: "bg-gray-600", text: "text-gray-550", cards: waiting, empty: "Nenhum pedido esperando.", action: { label: "Iniciar", tone: "neutral", next: "preparing" } },
      { title: "Na brasa", dot: "bg-signal-400", text: "text-signal-400", cards: onGrill, empty: "Nada na brasa.", action: { label: "Pronto", tone: "success", next: "ready" } },
    ];

    return (
      <main className="flex min-h-dvh flex-col gap-8 bg-black-800 p-12">
        {header(`${waitingComandas} ${waitingComandas === 1 ? "comanda" : "comandas"} na fila`)}
        <div className="grid flex-1 grid-cols-[24rem_1fr] gap-8">
          {areas.map((area) => (
            <section key={area.title} aria-label={area.title} className="flex flex-col gap-4">
              <h2 className={cn("flex items-center gap-3 text-2xl font-bold uppercase tracking-wide", area.text)}>
                <span className={cn("size-3 rounded-full", area.dot)} aria-hidden="true" />
                {area.title} · {area.cards.length}
              </h2>
              <div className="grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(min(22rem,100%),1fr))] content-start gap-6">
                {area.cards.map((card) => (
                  <TicketCard
                    key={card.orderId}
                    card={card}
                    now={now}
                    queue={data}
                    action={{ label: area.action.label, tone: area.action.tone, onClick: () => move.mutate({ orderId: card.orderId, status: area.action.next }) }}
                  />
                ))}
                {area.cards.length === 0 && <EmptyColumn text={area.empty} className="col-span-full" />}
              </div>
            </section>
          ))}
        </div>
      </main>
    );
  }

  const columns: { status: ItemStatus; title: string; dot: string; text: string; action: { label: string; tone: "neutral" | "success"; next: ItemStatus } }[] = [
    { status: "pending", title: "Na fila", dot: "bg-gray-600", text: "text-gray-600", action: { label: "Começar", tone: "neutral", next: "preparing" } },
    { status: "preparing", title: "Preparando", dot: "bg-signal-400", text: "text-signal-400", action: { label: "Pronto", tone: "success", next: "ready" } },
    { status: "ready", title: "Pronto", dot: "bg-tv-ready", text: "text-tv-ready", action: { label: "Retirado", tone: "neutral", next: "delivered" } },
  ];

  return (
    <main className="flex min-h-dvh flex-col gap-8 bg-black-800 p-12">
      {header(data.stationKind === "kitchen" ? "Porções e pratos · espetinhos vão para a churrasqueira" : null)}
      <div className="grid flex-1 grid-cols-3 gap-8">
        {columns.map((column) => {
          const inColumn = cards.filter((c) => c.status === column.status);
          return (
            <section key={column.status} aria-label={column.title} className="flex flex-col gap-4">
              <h2 className={cn("flex items-center gap-3 text-2xl font-bold uppercase tracking-wide", column.text)}>
                <span className={cn("size-3 rounded-full", column.dot)} aria-hidden="true" />
                {column.title} · {inColumn.length}
              </h2>
              {inColumn.map((card) => (
                <TicketCard
                  key={card.orderId}
                  card={card}
                  now={now}
                  queue={data}
                  // No pronto, o tempo conta desde que ficou pronto; nas outras, desde que o pedido entrou.
                  since={column.status === "ready" ? latest(card.items.map((i) => i.readyAt)) ?? card.createdAt : card.createdAt}
                  showDelay={column.status !== "ready"}
                  action={{ label: column.action.label, tone: column.action.tone, onClick: () => move.mutate({ orderId: card.orderId, status: column.action.next }) }}
                />
              ))}
            </section>
          );
        })}
      </div>
    </main>
  );
}

function latest(values: (string | null)[]) {
  return values.filter((v): v is string => !!v).sort().at(-1) ?? null;
}

function EmptyColumn({ text, className }: { text: string; className?: string }) {
  return <p className={cn("rounded-3xl border border-dashed border-black-600 p-10 text-center text-2xl text-gray-600", className)}>{text}</p>;
}

function TicketCard({
  card,
  now,
  queue,
  action,
  since = card.createdAt,
  showDelay = true,
}: {
  card: OrderCard;
  now: number;
  queue: StationQueue;
  action: { label: string; tone: "neutral" | "success"; onClick: () => void };
  since?: string;
  showDelay?: boolean;
}) {
  const minutes = minutesSince(since, now);
  const delay = showDelay ? delayOf(minutes, queue) : "normal";

  return (
    <article
      className={cn(
        "flex flex-col gap-4 rounded-3xl bg-black-700 p-6 animate-jx-in",
        delay === "late" && "ring-2 ring-inset ring-tv-late",
      )}
      aria-label={`Comanda ${card.comandaNumber}`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="font-display text-6xl leading-none text-white">{card.comandaNumber}</span>
        <span
          className={cn(
            "flex items-center gap-1.5 whitespace-nowrap text-xl font-semibold",
            delay === "late" ? "text-tv-late" : delay === "warn" ? "text-tv-warn" : "text-gray-550",
          )}
        >
          <ClockIcon className="size-5 shrink-0" />
          há {waitLabel(minutes)}
          {delay === "late" && <span className="sr-only">(atrasado)</span>}
        </span>
      </div>
      <ul className="flex flex-col gap-1 text-3xl font-medium text-white">
        {card.items.map((item) => (
          <li key={item.id} className="flex gap-3">
            <span className="shrink-0">{quantity(item.quantity)}</span>
            <span className="min-w-0 break-words">{item.productName}</span>
          </li>
        ))}
      </ul>
      {card.notes.map((note) => (
        <p key={note} className="text-xl font-semibold text-tv-warn">{note}</p>
      ))}
      <button
        type="button"
        onClick={action.onClick}
        className={cn(
          "mt-auto flex h-16 items-center justify-center gap-2 rounded-2xl text-2xl font-semibold text-white transition-colors",
          action.tone === "success" ? "bg-support-green hover:bg-support-green/90" : "bg-black-600 hover:bg-gray-700",
        )}
      >
        {action.tone === "success" && <CheckIcon className="size-6" />}
        {action.label}
      </button>
    </article>
  );
}
