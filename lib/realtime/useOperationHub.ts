"use client";

import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from "@microsoft/signalr";
import { useEffect, useRef, useState } from "react";

import { Service } from "@/lib/api/client";
import { isAccessTokenExpiring } from "@/lib/api/decodeAccessToken";

/** Mensagem "changed" do hub (Api/Realtime/OperationEvents.cs). O hub só avisa; o estado vem da API. */
export type OperationChanged = {
  kind: "station" | "ready_board" | "tab" | "comandas" | "item_ready";
  stationId: string | null;
  tabId: string | null;
  orderId?: string | null;
  comandaNumber?: number | null;
  staffMemberId?: string | null;
};

/**
 * Endereço do hub, direto na API (o rewrite do Next não repassa WebSocket).
 * Ex.: https://api.jantix.com.br/v1/hubs/operation. Sem a variável, as telas ficam só no polling.
 */
const HUB_URL = process.env.NEXT_PUBLIC_HUB_URL ?? "";

async function currentToken(): Promise<string> {
  const token = Service.getAccessToken();

  if (token && !isAccessTokenExpiring(token, 30)) {
    return token;
  }

  try {
    return await Service.refreshSession();
  } catch {
    return token ?? "";
  }
}

/**
 * Liga a tela ao hub /hubs/operation. Devolve `live`: true enquanto a conexão está de pé.
 * Com o hub caído, quem chama aumenta a frequência do polling (TV-08: atualiza sozinha em poucos segundos).
 * `stationId`: monitor de estação entra também no grupo da estação.
 */
export function useOperationHub(enabled: boolean, onChanged: (message: OperationChanged) => void, stationId?: string | null) {
  const [live, setLive] = useState(false);
  const handlerRef = useRef(onChanged);
  handlerRef.current = onChanged;

  useEffect(() => {
    if (!enabled || !HUB_URL) {
      setLive(false);
      return;
    }

    let stopped = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const connection: HubConnection = new HubConnectionBuilder()
      .withUrl(HUB_URL, { accessTokenFactory: currentToken })
      .withAutomaticReconnect([0, 2_000, 5_000, 10_000, 20_000, 30_000])
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on("changed", (message: OperationChanged) => handlerRef.current(message));

    const watch = async () => {
      if (stationId) {
        await connection.invoke("WatchStation", stationId);
      }
    };

    connection.onreconnecting(() => setLive(false));
    connection.onreconnected(async () => {
      await watch().catch(() => undefined);
      setLive(true);
      // Pode ter perdido avisos enquanto caiu: busca tudo de novo.
      handlerRef.current({ kind: "comandas", stationId: null, tabId: null });
    });
    connection.onclose(() => {
      setLive(false);
      if (!stopped) {
        retryTimer = setTimeout(start, 15_000);
      }
    });

    async function start() {
      if (stopped || connection.state !== HubConnectionState.Disconnected) {
        return;
      }

      try {
        await connection.start();
        await watch();
        setLive(true);
      } catch {
        setLive(false);
        if (!stopped) {
          retryTimer = setTimeout(start, 15_000);
        }
      }
    }

    start();

    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      connection.stop().catch(() => undefined);
    };
  }, [enabled, stationId]);

  return live;
}

/** Polling de apoio: devagar com o hub de pé, rápido sem ele. */
export function pollInterval(live: boolean) {
  return live ? 30_000 : 5_000;
}
