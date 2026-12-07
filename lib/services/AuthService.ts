import { authClient, Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { ListResponse } from "@/lib/api/types/common";
import { StaffDirectoryEntry } from "@/lib/api/types/menu";
import { SessionTokens } from "@/lib/api/types/session";

/**
 * Sessões pelo BFF (`/api/auth/*`): o refresh token nunca chega ao JavaScript.
 * Conta do dono: login, refresh, troca de estabelecimento e saída.
 * Aparelho pareado: pareamento com o código de 6 dígitos, refresh e "desparear este navegador".
 */
export class AuthService extends Service {
  static login(payload: AuthService.LoginPayload) {
    return this.request(() => authClient.post<ApiResult<SessionTokens>>("/login", payload));
  }

  /** AS-02: cria a conta do dono e já abre a sessão (ainda sem restaurante). */
  static signUp(payload: AuthService.SignUpPayload) {
    return this.request(() => authClient.post<ApiResult<SessionTokens>>("/signup", payload));
  }

  /** AS-02b: aceite dos Termos de Uso ou da Política de Privacidade, na versão em vigor. */
  static grantConsent(type: "terms" | "privacy_policy", version: string) {
    return this.request(() => this.client.post<ApiResult<unknown>>("/me/consents", { type, version }));
  }

  static refresh() {
    return this.request(() => authClient.post<ApiResult<SessionTokens>>("/refresh"));
  }

  /** Conta com mais de um estabelecimento escolhe em qual entrar (tokens novos). */
  static selectEstablishment(establishmentId: string) {
    return this.request(() => authClient.post<ApiResult<SessionTokens>>("/establishment", { establishmentId }));
  }

  static logout() {
    return this.request(() => authClient.post<ApiResult<boolean>>("/logout"));
  }

  static pairDevice(code: string) {
    return this.request(() => authClient.post<ApiResult<SessionTokens>>("/device-pair", { code }));
  }

  static refreshDevice() {
    return this.request(() => authClient.post<ApiResult<SessionTokens>>("/device-refresh"));
  }

  /** Computador do caixa pareado: grade de quem tem PIN (AS-34). */
  static directory() {
    return this.request(() => authClient.post<ApiResult<ListResponse<StaffDirectoryEntry>>>("/directory"));
  }

  /** Computador do caixa pareado: o funcionário entra com o PIN. */
  static pin(staffMemberId: string, pin: string) {
    return this.request(() => authClient.post<ApiResult<SessionTokens>>("/pin", { staffMemberId, pin }));
  }

  /** AS-14: manda o link de redefinição. Responde igual exista ou não a conta. */
  static forgotPassword(email: string) {
    return this.request(() => authClient.post<ApiResult<boolean>>("/password-forgot", { email }));
  }

  /** Senha nova com o token do link. Encerra todas as sessões da conta. */
  static resetPassword(token: string, password: string) {
    return this.request(() => authClient.post<ApiResult<boolean>>("/password-reset", { token, password }));
  }

  static unpairDevice() {
    return this.request(() => authClient.post<ApiResult<boolean>>("/device-unpair"));
  }
}

export declare namespace AuthService {
  type LoginPayload = { email: string; password: string };
  type SignUpPayload = { name: string; email: string; password: string; phone?: string | null };
}
