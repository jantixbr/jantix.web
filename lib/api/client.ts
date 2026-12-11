import axios, { AxiosResponse, InternalAxiosRequestConfig, isAxiosError } from "axios";

import { isAccessTokenExpiring } from "./decodeAccessToken";
import { parseApiError } from "./parseApiError";
import { unwrap } from "./unwrap";
import { ApiResult } from "./types/ApiResult";

type RetriableRequestConfig = InternalAxiosRequestConfig & { _retry?: boolean };

/** Renova antes de enviar quando faltar menos que isso para o access token expirar. */
const REFRESH_MARGIN_SECONDS = 60;

/**
 * Chamadas à API passam pelo mesmo domínio (`/api/v1/*`), e o Next as repassa ao backend
 * (rewrite em next.config.mjs). Sem CORS e sem a URL da API embutida no bundle.
 *
 * As rotas `/auth/*` NÃO passam por aqui: o refresh token fica num cookie HttpOnly
 * controlado por `app/api/auth/[action]/route.ts` (ver `authClient`).
 */
const apiClient = axios.create({
  baseURL: "/api/v1",
  timeout: 15000,
  headers: { "X-Client-Kind": "web" },
});

/** BFF de autenticação (route handlers do Next): devolve só o access token. */
export const authClient = axios.create({
  baseURL: "/api/auth",
  timeout: 15000,
  withCredentials: true,
});

export abstract class Service {
  private static accessToken: string | null = null;
  private static refreshHandler: ((rejectedToken?: string) => Promise<string>) | null = null;
  private static refreshPromise: Promise<string> | null = null;
  private static requestInterceptorId: number | undefined;
  private static responseInterceptorId: number | undefined;

  protected static client = apiClient;

  /** Executa a chamada, devolve o `value` do Result<T> e converte qualquer falha em ApiException. */
  protected static async request<T>(call: () => Promise<AxiosResponse<ApiResult<T>>>): Promise<T> {
    try {
      return unwrap(await call());
    } catch (error) {
      throw parseApiError(error);
    }
  }

  static getAccessToken() {
    return Service.accessToken;
  }

  static setAccessToken(accessToken: string) {
    Service.accessToken = accessToken;
    Service.client.defaults.headers.common.Authorization = `Bearer ${accessToken}`;
  }

  static removeAccessToken() {
    Service.accessToken = null;
    delete Service.client.defaults.headers.common.Authorization;
  }

  /**
   * Renovação única por aba (single-flight). Entre abas, quem serializa é o handler
   * (Web Locks em `lib/session/refreshLock.ts`): o backend trata dois usos do mesmo
   * refresh token como reuso e encerra a sessão.
   * @param rejectedToken access token que acabou de receber 401, para não ser reaproveitado.
   */
  static refreshSession(rejectedToken?: string): Promise<string> {
    const handler = Service.refreshHandler;

    if (!handler) {
      return Promise.reject(new Error("Refresh handler não configurado."));
    }

    if (!Service.refreshPromise) {
      Service.refreshPromise = handler(rejectedToken).finally(() => {
        Service.refreshPromise = null;
      });
    }

    return Service.refreshPromise;
  }

  static removeRefreshTokenHandler() {
    if (Service.requestInterceptorId !== undefined) {
      Service.client.interceptors.request.eject(Service.requestInterceptorId);
      Service.requestInterceptorId = undefined;
    }

    if (Service.responseInterceptorId !== undefined) {
      Service.client.interceptors.response.eject(Service.responseInterceptorId);
      Service.responseInterceptorId = undefined;
    }

    Service.refreshHandler = null;
  }

  /** @param refreshHandler renova a sessão e devolve o novo access token. */
  static setRefreshTokenHandler(refreshHandler: (rejectedToken?: string) => Promise<string>) {
    Service.removeRefreshTokenHandler();
    Service.refreshHandler = refreshHandler;

    // Proativo: renova antes de enviar se o access token estiver para expirar.
    Service.requestInterceptorId = Service.client.interceptors.request.use(async (config) => {
      const token = Service.accessToken;

      if (!token || !isAccessTokenExpiring(token, REFRESH_MARGIN_SECONDS)) {
        return config;
      }

      try {
        const newToken = await Service.refreshSession();
        config.headers.Authorization = `Bearer ${newToken}`;
      } catch {
        // Segue com o token atual; se o backend responder 401, o interceptor de resposta trata.
      }

      return config;
    });

    // Reativo: em 401, renova e repete a requisição uma única vez.
    Service.responseInterceptorId = Service.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (!isAxiosError(error) || error.response?.status !== 401 || !error.config) {
          return Promise.reject(error);
        }

        const config = error.config as RetriableRequestConfig;

        if (config._retry) {
          return Promise.reject(error);
        }

        config._retry = true;

        const rejectedToken = String(config.headers.Authorization ?? "").replace(/^Bearer /, "");
        const newToken = await Service.refreshSession(rejectedToken);
        config.headers.Authorization = `Bearer ${newToken}`;

        return Service.client(config);
      },
    );
  }
}
