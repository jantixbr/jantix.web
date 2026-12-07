/**
 * Variáveis lidas no BUILD (rewrites e headers são gravados no manifesto do Next):
 * - API_URL: backend, terminando em /v1. De servidor, sem NEXT_PUBLIC_.
 * - NEXT_PUBLIC_HUB_URL: hub SignalR direto na API (ex.: https://api.jantix.com.br/v1/hubs/operation).
 *   O rewrite do Next não repassa WebSocket, então o navegador fala com a API só para o hub.
 *   A origem dele entra no connect-src do CSP (https e wss).
 */
const apiUrl = (process.env.API_URL ?? "").replace(/\/+$/, "");
const hubUrl = process.env.NEXT_PUBLIC_HUB_URL ?? "";
const hubOrigins = (() => {
  if (!hubUrl) return "";
  try {
    const url = new URL(hubUrl);
    const ws = url.protocol === "https:" ? "wss:" : "ws:";
    return ` ${url.origin} ${ws}//${url.host}`;
  } catch {
    return "";
  }
})();
const isDev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  // 'unsafe-inline': bootstrap do Next e JSON-LD do FAQ. Próximo passo: nonce no middleware.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // A API é chamada no mesmo domínio (/api/v1, proxy). Fora dele, só o hub das telas em tempo real.
  `connect-src 'self'${hubOrigins}${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "microphone=(), camera=(), geolocation=(), payment=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Respostas da API e do BFF nunca vão para cache compartilhado.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  async rewrites() {
    if (!apiUrl) {
      return [];
    }

    // /api/v1/* → backend. /api/v1/auth/* é bloqueado no middleware (login e refresh só pelo BFF).
    return [{ source: "/api/v1/:path*", destination: `${apiUrl}/:path*` }];
  },
};

export default nextConfig;
