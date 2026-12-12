"use client";

import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { Service } from "@/lib/api/client";
import { decodeAccessToken } from "@/lib/api/decodeAccessToken";
import { parseApiError } from "@/lib/api/parseApiError";
import { SessionInfo, SessionTokens } from "@/lib/api/types/session";
import { AuthService } from "@/lib/services/AuthService";
import { PAIRED_COOKIE, SIGNED_COOKIE } from "@/lib/session/cookies";
import { createSessionSync } from "@/lib/session/refreshLock";

export type SessionMode = "account" | "device";

type SessionContextValue = {
  mode: SessionMode;
  /** Sessão restaurada (ou não há sessão). Antes disso, não decidir rota. */
  isReady: boolean;
  session: SessionInfo | null;
  /** true quando a sessão acabou porque o refresh deixou de valer (expirou, aparelho desligado). */
  sessionExpired: boolean;
  /** Cadastro do dono (AS-02): cria a conta e já entra nela, ainda sem restaurante. */
  signUp: (payload: AuthService.SignUpPayload) => Promise<SessionInfo>;
  /** Conta do dono: e-mail e senha (AS-13). */
  signIn: (payload: AuthService.LoginPayload) => Promise<SessionInfo>;
  /** Conta com vários estabelecimentos: escolhe um. */
  selectEstablishment: (establishmentId: string) => Promise<SessionInfo>;
  /** Aparelho: pareia com o código de 6 dígitos (RG-31). */
  pair: (code: string) => Promise<SessionInfo>;
  /** Computador do caixa pareado: o funcionário entra com o PIN (AS-34). */
  pinLogin: (staffMemberId: string, pin: string) => Promise<SessionInfo>;
  /** Conta: sai. Aparelho: despareia este navegador. */
  signOut: () => Promise<void>;
  can: (permission: string) => boolean;
};

const SessionContext = createContext<SessionContextValue | null>(null);

const syncs = { account: createSessionSync("account"), device: createSessionSync("device") };

/** Quem é a sessão: mudou isso, nada do cache anterior serve (outra conta, outro funcionário, outra casa). */
export function sessionIdentity(info: SessionInfo | null) {
  return info ? `${info.kind}:${info.id}:${info.establishmentId ?? ""}` : null;
}

function hasCookie(name: string) {
  return typeof document !== "undefined" && document.cookie.split("; ").some((c) => c === `${name}=1`);
}

/**
 * Sessão web. O access token fica só em memória; o refresh token, num cookie HttpOnly do BFF.
 * - mode "account": dono, com e-mail e senha (área de gestão).
 * - mode "device": aparelho pareado (telas grandes). Fica pareado até alguém desligar o aparelho
 *   em Configurações → Aparelhos ou despareá-lo aqui.
 * O refresh é serializado entre abas, e entrar/sair se propaga entre elas.
 */
function SessionStateProvider({ mode, children }: { mode: SessionMode; children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const sync = syncs[mode];
  const [isReady, setIsReady] = useState(false);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const identity = useRef<string | null>(null);

  /**
   * Token novo (login, refresh ou outra aba). Se a identidade mudou (outra aba entrou em outra conta ou trocou de
   * estabelecimento), o cache da sessão anterior é descartado antes de a tela renderizar com a nova.
   */
  const applyToken = useCallback((accessToken: string) => {
    Service.setAccessToken(accessToken);
    const info = decodeAccessToken(accessToken);
    const next = sessionIdentity(info);
    if (identity.current !== null && identity.current !== next) {
      queryClient.clear();
    }
    identity.current = next;
    setSession(info);
    return info;
  }, [queryClient]);

  const clearLocalSession = useCallback(() => {
    Service.removeAccessToken();
    Service.removeRefreshTokenHandler();
    queryClient.clear();
    identity.current = null;
    setSession(null);
  }, [queryClient]);

  /** Refresh recusado → encerra a sessão. Falha de rede → mantém e deixa a requisição falhar. */
  const refreshSession = useCallback(async (rejectedToken?: string): Promise<string> => {
    try {
      const token = await sync.withRefreshLock(
        async () => (await (mode === "device" ? AuthService.refreshDevice() : AuthService.refresh())).accessToken,
        rejectedToken,
      );
      applyToken(token);
      return token;
    } catch (error) {
      const apiError = parseApiError(error);

      if (!apiError.isNetworkError && (apiError.status === 400 || apiError.status === 401)) {
        clearLocalSession();
        sync.broadcastSignedOut();
        setSessionExpired(true);
      }

      throw apiError;
    }
  }, [applyToken, clearLocalSession, mode, sync]);

  // Restaura a sessão a partir do cookie.
  useEffect(() => {
    let cancelled = false;

    async function boot() {
      if (!hasCookie(mode === "device" ? PAIRED_COOKIE : SIGNED_COOKIE)) {
        setIsReady(true);
        return;
      }

      Service.setRefreshTokenHandler(refreshSession);

      try {
        await Service.refreshSession();
      } catch {
        // Refresh recusado: sessão já limpa. Sem rede: a tela mostra o aviso e tenta de novo.
      } finally {
        if (!cancelled) {
          setIsReady(true);
        }
      }
    }

    boot();

    return () => {
      cancelled = true;
    };
  }, [mode, refreshSession]);

  // Outras abas: token novo e saída.
  useEffect(() => sync.subscribe({
    onToken: (token) => {
      Service.setRefreshTokenHandler(refreshSession);
      applyToken(token);
    },
    onSignedOut: () => clearLocalSession(),
  }), [applyToken, clearLocalSession, refreshSession, sync]);

  const start = useCallback((tokens: SessionTokens) => {
    Service.setRefreshTokenHandler(refreshSession);
    const info = applyToken(tokens.accessToken);
    sync.broadcastToken(tokens.accessToken);
    setSessionExpired(false);
    return info;
  }, [applyToken, refreshSession, sync]);

  const signIn = useCallback(async (payload: AuthService.LoginPayload) => start(await AuthService.login(payload)), [start]);

  const signUp = useCallback(async (payload: AuthService.SignUpPayload) => start(await AuthService.signUp(payload)), [start]);

  const selectEstablishment = useCallback(async (establishmentId: string) => {
    queryClient.clear();
    return start(await AuthService.selectEstablishment(establishmentId));
  }, [queryClient, start]);

  const pair = useCallback(async (code: string) => start(await AuthService.pairDevice(code)), [start]);

  const pinLogin = useCallback(async (staffMemberId: string, pin: string) => {
    queryClient.clear();
    return start(await AuthService.pin(staffMemberId, pin));
  }, [queryClient, start]);

  const signOut = useCallback(async () => {
    try {
      await (mode === "device" ? AuthService.unpairDevice() : AuthService.logout());
    } catch {
      // A saída local acontece do mesmo jeito.
    } finally {
      clearLocalSession();
      sync.broadcastSignedOut();
    }
  }, [clearLocalSession, mode, sync]);

  const value = useMemo<SessionContextValue>(() => ({
    mode,
    isReady,
    session,
    sessionExpired,
    signUp,
    signIn,
    selectEstablishment,
    pair,
    pinLogin,
    signOut,
    can: (permission: string) => !!session?.permissions.includes(permission),
  }), [isReady, mode, pair, pinLogin, selectEstablishment, session, sessionExpired, signIn, signOut, signUp]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/** React Query + sessão. A landing não carrega nada disso. */
export function SessionProvider({ mode, children }: { mode: SessionMode; children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 15_000 },
          mutations: { retry: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <SessionStateProvider mode={mode}>{children}</SessionStateProvider>
    </QueryClientProvider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error("useSession precisa estar dentro de <SessionProvider>.");
  }

  return context;
}
