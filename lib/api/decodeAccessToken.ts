import { DeviceKind, SessionInfo, SessionKind } from "./types/session";

type AccessTokenClaims = {
  sub: string;
  kind?: SessionKind;
  name?: string;
  given_name?: string;
  initials?: string;
  email?: string;
  est?: string;
  stf?: string;
  dev?: string;
  dkind?: DeviceKind;
  stn?: string;
  roles?: string | string[];
  perms?: string | string[];
  exp: number;
};

/** Decodifica um segmento base64url como texto UTF-8 (nomes com acento). */
function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const percentEncoded = Array.from(binary, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0")}`).join("");
  return decodeURIComponent(percentEncoded);
}

function readClaims(token: string): AccessTokenClaims {
  const [, payload] = token.split(".");

  if (!payload) {
    throw new Error("Access token inválido.");
  }

  return JSON.parse(decodeBase64Url(payload)) as AccessTokenClaims;
}

/** Um claim com um valor só chega como texto; com vários, como lista. */
function asList(value: string | string[] | undefined): string[] {
  if (!value) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

/**
 * Lê a sessão do access token. A assinatura NÃO é validada aqui: isso é papel do backend.
 * O app só usa os dados para decidir telas e menus (RG-02); quem protege os dados é a API.
 */
export function decodeAccessToken(token: string): SessionInfo {
  const claims = readClaims(token);
  const name = claims.name ?? claims.email ?? "";

  return {
    kind: claims.kind ?? "user",
    id: claims.sub,
    name,
    firstName: claims.given_name ?? name.split(" ")[0] ?? "",
    initials: claims.initials ?? name.charAt(0).toUpperCase(),
    email: claims.email ?? null,
    establishmentId: claims.est ?? null,
    staffMemberId: claims.stf ?? null,
    deviceId: claims.dev ?? null,
    deviceKind: claims.dkind ?? null,
    stationId: claims.stn ?? null,
    roles: asList(claims.roles),
    permissions: asList(claims.perms),
    expiresAt: claims.exp * 1000,
  };
}

/** true se o token já expirou ou expira nos próximos `marginSeconds` segundos. */
export function isAccessTokenExpiring(token: string, marginSeconds = 0): boolean {
  try {
    const { exp } = readClaims(token);
    return exp * 1000 - marginSeconds * 1000 <= Date.now();
  } catch {
    return true;
  }
}
