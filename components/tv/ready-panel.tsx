"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Logo } from "@/components/logo";
import { CheckIcon, FlameIcon } from "@/components/ui/icons";
import { parseApiError } from "@/lib/api/parseApiError";
import { pollInterval, useOperationHub } from "@/lib/realtime/useOperationHub";
import { FloorService } from "@/lib/services/FloorService";
import { MeService } from "@/lib/services/MeService";

import { TvStatus } from "./tv-status";

const KEY = ["tv", "ready-board"] as const;

/**
 * Painel do cliente (TV-13 a TV-17): só números de comanda. "Na brasa" = pedidos com item na fila ou no
 * preparo; "Pronto! Pode retirar" = pedidos com tudo pronto, até a entrega ou o tempo configurado.
 */
export function ReadyPanel() {
  const queryClient = useQueryClient();
  const live = useOperationHub(true, (message) => {
    if (message.kind !== "tab") queryClient.invalidateQueries({ queryKey: KEY });
  });

  const board = useQuery({
    queryKey: KEY,
    queryFn: () => FloorService.readyBoard(),
    refetchInterval: pollInterval(live),
    refetchIntervalInBackground: true,
  });
  const me = useQuery({ queryKey: ["me"], queryFn: () => MeService.get(), staleTime: 10 * 60_000 });

  if (!board.data) {
    return <TvStatus loading={board.isLoading} message={board.error ? parseApiError(board.error).firstMessage() : undefined} />;
  }

  const { preparing, ready } = board.data;
  // Quem ficou pronto também pode ter outro pedido na brasa: o número aparece só como pronto.
  const readyNumbers = ready.map((r) => r.comandaNumber);
  const onGrill = preparing.filter((n) => !readyNumbers.includes(n));

  return (
    <main className="flex min-h-dvh flex-col gap-10 bg-gray-100 px-16 py-12 text-black-800">
      <header className="flex items-center justify-between">
        <Logo className="h-14 w-auto" />
        <div className="flex items-center gap-4">
          {!live && <span className="rounded-full bg-gray-200 px-3 py-1 text-base text-gray-700">Atualizando a cada 5 s</span>}
          <span className="font-display text-4xl">{me.data?.establishment?.tradeName ?? ""}</span>
        </div>
      </header>

      <div className="grid flex-1 grid-cols-[2fr_3fr] gap-10">
        <section aria-labelledby="na-brasa" className="flex flex-col gap-8 rounded-[2.5rem] bg-gray-200 p-10">
          <h2 id="na-brasa" className="flex items-center gap-4 font-display text-5xl text-signal-700">
            <FlameIcon className="size-11 text-black-800" />
            Na brasa
          </h2>
          <ul className="grid auto-rows-min grid-cols-2 gap-5">
            {onGrill.map((number) => (
              <li key={number} className="flex h-36 items-center justify-center rounded-3xl bg-white font-display text-[96px] leading-none ring-1 ring-inset ring-gray-450">
                {number}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="pronto" aria-live="polite" className="flex flex-col gap-8 rounded-[2.5rem] border-[3px] border-tv-ready-line bg-tv-ready-bg p-10">
          <h2 id="pronto" className="flex items-center gap-4 font-display text-5xl text-support-green">
            <CheckIcon className="size-11" />
            Pronto! Pode retirar
          </h2>
          <ul className="grid auto-rows-min grid-cols-3 gap-5">
            {ready.map((r) => (
              <li key={r.comandaNumber} className="flex h-48 items-center justify-center rounded-3xl bg-support-green font-display text-[128px] leading-none text-white animate-jx-in">
                {r.comandaNumber}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="text-center text-3xl text-gray-700">Procure o número da sua comanda. Quando ficar verde, é só retirar no balcão.</p>
    </main>
  );
}
