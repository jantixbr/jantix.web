/**
 * Cookies das sessões web. Usados pelo BFF (route handlers) e pelo middleware.
 *
 * Conta do dono:
 * - `REFRESH_COOKIE`: refresh token. HttpOnly, Secure, SameSite=Strict e Path=/api/auth,
 *   então o JavaScript não lê e o navegador só envia para o BFF.
 * - `SIGNED_COOKIE`: só a marca "tem sessão" ("1"). Serve para o middleware redirecionar antes
 *   de renderizar e para o app saber se vale tentar o refresh no carregamento.
 *
 * Aparelho pareado (TV da churrasqueira, da cozinha, painel do cliente, computador do caixa):
 * - `DEVICE_COOKIE`: refresh token do aparelho, com as mesmas proteções.
 * - `PAIRED_COOKIE`: a marca "este navegador está pareado" ("1").
 *
 * As duas sessões convivem no mesmo navegador: o dono pode estar logado no computador do caixa
 * pareado. Cada área do site usa a sua.
 */
export const REFRESH_COOKIE = "jx_rt";
export const SIGNED_COOKIE = "jx_signed";
export const DEVICE_COOKIE = "jx_dev";
export const PAIRED_COOKIE = "jx_paired";
export const REFRESH_COOKIE_PATH = "/api/auth";
/** Igual à validade do refresh token no backend (30 dias; renovada a cada uso). */
export const REFRESH_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
/** O aparelho fica pareado enquanto for usado: o cookie é renovado a cada refresh. */
export const DEVICE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
