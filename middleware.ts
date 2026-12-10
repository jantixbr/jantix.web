import { NextRequest, NextResponse } from "next/server";

import { PAIRED_COOKIE, SIGNED_COOKIE } from "@/lib/session/cookies";

/** Rotas da gestão (route group `app/(gestao)/(painel)`). */
const PROTECTED_PREFIXES = ["/inicio", "/caixa", "/pesagem", "/comandas", "/configuracoes", "/configuracao-inicial", "/estoque", "/financeiro", "/equipe", "/assinatura", "/cardapio", "/relatorios", "/auditoria"];

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * - Bloqueia `/api/v1/auth/*` no proxy: login, pareamento e refresh só pelo BFF (`/api/auth/*`),
 *   para o refresh token nunca voltar no corpo de uma resposta lida pelo JavaScript.
 * - Manda para /entrar quem abre a gestão sem a marca de sessão, e para /tv/parear a TV sem pareamento.
 *   É só conforto: quem protege os dados é o backend, que exige o access token em toda chamada.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/api/v1/auth")) {
    return NextResponse.json({ title: "NotFound", status: 404 }, { status: 404 });
  }

  if (pathname === "/tv" && request.cookies.get(PAIRED_COOKIE)?.value !== "1") {
    const url = request.nextUrl.clone();
    url.pathname = "/tv/parear";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Área da equipe da Jantix: sem sessão, vai para o login dela (a API ainda confere o superadmin a cada chamada).
  if (startsWithAny(pathname, ["/admin"]) && pathname !== "/admin/entrar" && request.cookies.get(SIGNED_COOKIE)?.value !== "1") {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/entrar";
    url.search = `?next=${encodeURIComponent(`${pathname}${search}`)}`;
    return NextResponse.redirect(url);
  }

  if (startsWithAny(pathname, PROTECTED_PREFIXES) && request.cookies.get(SIGNED_COOKIE)?.value !== "1") {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = `?next=${encodeURIComponent(`${pathname}${search}`)}`;
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/v1/auth/:path*", "/tv", "/inicio/:path*", "/caixa/:path*", "/comandas/:path*", "/configuracoes/:path*", "/configuracao-inicial/:path*", "/estoque/:path*", "/financeiro/:path*", "/equipe/:path*", "/assinatura/:path*", "/cardapio/:path*", "/relatorios/:path*", "/auditoria/:path*", "/admin", "/admin/:path*"],
};
