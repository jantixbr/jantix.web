import { isAccessTokenExpiring } from "@/lib/api/decodeAccessToken";

/**
 * Coordenação da sessão entre abas.
 *
 * O backend rotaciona o refresh token a cada uso e trata o reuso como roubo (revoga a família
 * inteira). Duas abas renovando ao mesmo tempo com o mesmo cookie derrubariam a sessão.
 * Por isso:
 * - o refresh roda dentro de um Web Lock (`navigator.locks`), um de cada vez entre abas;
 * - quem renova avisa as outras abas pelo BroadcastChannel, com o access token novo;
 * - quem estava esperando o lock e já recebeu um token válido não chama o backend.
 *
 * O access token só fica em memória. O BroadcastChannel é da mesma origem e não sai do navegador.
 */

type SessionMessage =
  | { type: "token"; accessToken: string }
  | { type: "signed-out" };

export type SessionSync = ReturnType<typeof createSessionSync>;

/**
 * Uma sincronização por tipo de sessão: "account" (dono) e "device" (aparelho pareado).
 * Cada uma tem o próprio lock e o próprio canal, porque os refresh tokens são diferentes.
 */
export function createSessionSync(name: "account" | "device") {
  const lockName = `jantix-${name}-refresh`;
  const channelName = `jantix-${name}`;
  let channel: BroadcastChannel | null = null;
  let latestToken: string | null = null;

  function getChannel() {
    if (!channel && typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(channelName);
    }

    return channel;
  }

  /** Recebe os avisos das outras abas. Devolve a função para cancelar. */
  function subscribe(handlers: { onToken: (token: string) => void; onSignedOut: () => void }) {
    const ch = getChannel();

    if (!ch) {
      return () => undefined;
    }

    const listener = (event: MessageEvent<SessionMessage>) => {
      if (event.data?.type === "token") {
        latestToken = event.data.accessToken;
        handlers.onToken(event.data.accessToken);
      } else if (event.data?.type === "signed-out") {
        latestToken = null;
        handlers.onSignedOut();
      }
    };

    ch.addEventListener("message", listener);
    return () => ch.removeEventListener("message", listener);
  }

  function broadcastToken(accessToken: string) {
    latestToken = accessToken;
    getChannel()?.postMessage({ type: "token", accessToken } satisfies SessionMessage);
  }

  function broadcastSignedOut() {
    latestToken = null;
    getChannel()?.postMessage({ type: "signed-out" } satisfies SessionMessage);
  }

  /**
   * Executa `refresh` com exclusão entre abas. Se, ao conseguir o lock, outra aba já tiver
   * publicado um access token válido, devolve esse token sem chamar o backend.
   * `rejectedToken`: token que o backend acabou de recusar (401). Não serve mais, mesmo sem ter vencido
   * (ex.: aparelho desligado em Configurações → Aparelhos), então força a renovação.
   */
  async function withRefreshLock(refresh: () => Promise<string>, rejectedToken?: string): Promise<string> {
    const run = async () => {
      if (latestToken && latestToken !== rejectedToken && !isAccessTokenExpiring(latestToken, MARGIN_SECONDS)) {
        return latestToken;
      }

      const token = await refresh();
      broadcastToken(token);
      return token;
    };

    if (typeof navigator !== "undefined" && navigator.locks?.request) {
      return navigator.locks.request(lockName, run);
    }

    // Navegador sem Web Locks (raro): segue só com o single-flight da aba.
    return run();
  }

  return { subscribe, broadcastToken, broadcastSignedOut, withRefreshLock };
}

const MARGIN_SECONDS = 60;
