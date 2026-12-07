import { NextRequest, NextResponse } from "next/server";

import { callBackend, postToBackend } from "@/lib/server/backend";
import {
  DEVICE_COOKIE,
  DEVICE_MAX_AGE_SECONDS,
  PAIRED_COOKIE,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
  REFRESH_MAX_AGE_SECONDS,
  SIGNED_COOKIE,
} from "@/lib/session/cookies";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * BFF de autenticação: POST /api/auth/{action}.
 *
 * Conta do dono: signup (AS-02, já abre a sessão) · login · refresh · establishment · logout.
 * Aparelho pareado: device-pair · device-refresh · device-unpair.
 * Senha (AS-14): password-forgot (manda o link) e password-reset (grava a senha nova com o token do link).
 *   Não abrem sessão: depois do reset, a pessoa entra de novo com e-mail e senha.
 * Computador do caixa (AS-34): directory (grade de quem tem PIN) e pin (o funcionário entra com o PIN).
 *   As duas usam o aparelho pareado: o BFF renova a sessão do aparelho (cookie jx_dev) e chama a API com ela.
 *   A sessão do funcionário fica no mesmo cookie da conta (jx_rt); sair dela não despareia o computador.
 *
 * O backend devolve `{ accessToken, refreshToken, expiresIn, sessionKind, establishmentId }`.
 * Aqui o refresh token vai para um cookie HttpOnly e o navegador recebe o resto.
 * Assim, um XSS não consegue roubar a sessão.
 */

type Tokens = { accessToken: string; refreshToken: string; expiresIn: number; sessionKind: string; establishmentId: string | null };
type Envelope<T> = { value: T; isSuccess: boolean };
type Session = { refresh: string; marker: string; maxAge: number };

const ACCOUNT: Session = { refresh: REFRESH_COOKIE, marker: SIGNED_COOKIE, maxAge: REFRESH_MAX_AGE_SECONDS };
const DEVICE: Session = { refresh: DEVICE_COOKIE, marker: PAIRED_COOKIE, maxAge: DEVICE_MAX_AGE_SECONDS };

const ACTIONS = new Set(["signup", "login", "refresh", "establishment", "logout", "device-pair", "device-refresh", "device-unpair", "directory", "pin", "password-forgot", "password-reset"]);
const secure = process.env.NODE_ENV === "production";

function problem(status: number, title: string) {
  return NextResponse.json({ title, status }, { status });
}

/**
 * Defesa extra contra CSRF, além do SameSite=Strict: o POST precisa vir do próprio site.
 * Navegadores modernos sempre mandam Origin em POST.
 */
function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !!origin && origin === request.nextUrl.origin;
}

function setCookies(response: NextResponse, session: Session, refreshToken: string) {
  response.cookies.set(session.refresh, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: REFRESH_COOKIE_PATH,
    maxAge: session.maxAge,
  });
  response.cookies.set(session.marker, "1", {
    httpOnly: false,
    secure,
    sameSite: "strict",
    path: "/",
    maxAge: session.maxAge,
  });
}

function clearCookies(response: NextResponse, session: Session) {
  response.cookies.set(session.refresh, "", { httpOnly: true, secure, sameSite: "strict", path: REFRESH_COOKIE_PATH, maxAge: 0 });
  response.cookies.set(session.marker, "", { secure, sameSite: "strict", path: "/", maxAge: 0 });
}

function isTokens(body: unknown): body is Envelope<Tokens> {
  const value = (body as Envelope<Tokens> | null)?.value;
  return !!value && typeof value.accessToken === "string" && typeof value.refreshToken === "string";
}

/** Sucesso: troca o corpo pelo access token e grava o cookie. Erro: repassa o ProblemDetails. */
function sessionResponse(session: Session, status: number, body: unknown, clearOnFailure: boolean) {
  if (status >= 200 && status < 300 && isTokens(body)) {
    const { refreshToken, ...rest } = body.value;
    const response = NextResponse.json({ value: rest, isSuccess: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
    setCookies(response, session, refreshToken);
    return response;
  }

  const response = NextResponse.json(body ?? { title: "Unexpected", status }, { status: status >= 400 ? status : 502 });

  // Refresh recusado (expirado, revogado, aparelho desligado): a sessão local acabou.
  if (clearOnFailure && (status === 400 || status === 401)) {
    clearCookies(response, session);
  }

  return response;
}

async function readJson(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest, { params }: { params: { action: string } }) {
  const { action } = params;

  if (!ACTIONS.has(action)) {
    return problem(404, "NotFound");
  }

  if (!isSameOrigin(request)) {
    return problem(403, "Forbidden");
  }

  if (action === "login") {
    const payload = await readJson(request);
    if (!payload) {
      return problem(400, "InvalidBody");
    }

    const { status, body } = await postToBackend("/auth/login", payload, request);
    return sessionResponse(ACCOUNT, status, body, false);
  }

  if (action === "signup") {
    const payload = await readJson(request);
    if (!payload || typeof payload.name !== "string" || typeof payload.email !== "string" || typeof payload.password !== "string") {
      return problem(400, "InvalidBody");
    }

    const phone = typeof payload.phone === "string" && payload.phone ? payload.phone : null;
    const { status, body } = await postToBackend("/auth/signup", { name: payload.name, email: payload.email, password: payload.password, phone }, request);
    return sessionResponse(ACCOUNT, status, body, false);
  }

  if (action === "device-pair") {
    const payload = await readJson(request);
    if (!payload || typeof payload.code !== "string") {
      return problem(400, "InvalidBody");
    }

    const { status, body } = await postToBackend("/auth/device/pair", { code: payload.code }, request);
    return sessionResponse(DEVICE, status, body, false);
  }

  if (action === "password-forgot" || action === "password-reset") {
    const payload = await readJson(request);
    const valid = action === "password-forgot"
      ? typeof payload?.email === "string"
      : typeof payload?.token === "string" && typeof payload?.password === "string";
    if (!payload || !valid) {
      return problem(400, "InvalidBody");
    }

    const path = action === "password-forgot" ? "/auth/password/forgot" : "/auth/password/reset";
    const body = action === "password-forgot" ? { email: payload.email } : { token: payload.token, password: payload.password };
    const { status, body: result } = await postToBackend(path, body, request);
    return NextResponse.json(result ?? { title: "Unexpected", status }, { status: status >= 200 && status < 300 ? 200 : status >= 400 ? status : 502, headers: { "Cache-Control": "no-store" } });
  }

  if (action === "directory" || action === "pin") {
    return withDevice(request, action);
  }

  const session = action.startsWith("device-") ? DEVICE : ACCOUNT;
  const refreshToken = request.cookies.get(session.refresh)?.value;

  if (action === "refresh" || action === "device-refresh") {
    if (!refreshToken) {
      const response = problem(401, "Unauthorized");
      clearCookies(response, session);
      return response;
    }

    const { status, body } = await postToBackend("/auth/refresh", { refreshToken }, request);
    return sessionResponse(session, status, body, true);
  }

  if (action === "establishment") {
    const payload = await readJson(request);
    if (!refreshToken) {
      return problem(401, "Unauthorized");
    }
    if (!payload || typeof payload.establishmentId !== "string") {
      return problem(400, "InvalidBody");
    }

    const { status, body } = await postToBackend("/auth/establishment", { refreshToken, establishmentId: payload.establishmentId }, request);
    return sessionResponse(ACCOUNT, status, body, true);
  }

  // logout / device-unpair: revoga no backend quando houver cookie e limpa tudo de qualquer jeito.
  if (refreshToken) {
    await postToBackend("/auth/logout", { refreshToken }, request);
  }

  const response = NextResponse.json({ value: true, isSuccess: true });
  clearCookies(response, session);
  return response;
}

/**
 * Grade e PIN do computador do caixa: renova a sessão do aparelho (gira o refresh token, grava o cookie novo)
 * e usa o access token dele na chamada. Aparelho desligado no web → limpa o pareamento.
 */
async function withDevice(request: NextRequest, action: "directory" | "pin") {
  const deviceRefresh = request.cookies.get(DEVICE_COOKIE)?.value;
  if (!deviceRefresh) {
    return problem(401, "DeviceNotPaired");
  }

  const payload = action === "pin" ? await readJson(request) : null;
  if (action === "pin" && (!payload || typeof payload.pin !== "string" || typeof payload.staffMemberId !== "string")) {
    return problem(400, "InvalidBody");
  }

  const renewed = await postToBackend("/auth/refresh", { refreshToken: deviceRefresh }, request);
  if (!isTokens(renewed.body) || renewed.status >= 300) {
    const response = NextResponse.json(renewed.body ?? { title: "Unauthorized", status: 401 }, { status: renewed.status >= 400 ? renewed.status : 502 });
    if (renewed.status === 400 || renewed.status === 401) {
      clearCookies(response, DEVICE);
    }
    return response;
  }

  const device = renewed.body.value;

  if (action === "directory") {
    const { status, body } = await callBackend("GET", "/staff/directory", null, request, device.accessToken);
    const response = NextResponse.json(body ?? { title: "Unexpected", status }, { status: status >= 200 && status < 300 ? 200 : status >= 400 ? status : 502 });
    setCookies(response, DEVICE, device.refreshToken);
    return response;
  }

  const { status, body } = await callBackend("POST", "/auth/pin", { pin: payload!.pin, staffMemberId: payload!.staffMemberId }, request, device.accessToken);
  const response = sessionResponse(ACCOUNT, status, body, false);
  setCookies(response, DEVICE, device.refreshToken);
  return response;
}
