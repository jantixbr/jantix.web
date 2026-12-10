import { Permissions } from "@/lib/api/types/session";

/** Página inicial escolhida para este aparelho (ex.: o tablet ao lado da balança abre na Pesagem). */
export const DEVICE_HOME_KEY = "jx_device_home";

/**
 * Para onde vai quem acabou de entrar:
 * 1. a página escolhida para este aparelho, se a pessoa tiver acesso a ela;
 * 2. pelo PIN, quem opera o caixa cai no Caixa e quem só pesa cai na Pesagem;
 * 3. o resto, no Início.
 */
export function homeFor(kind: string, permissions: string[]) {
  let preferred: string | null = null;
  try {
    preferred = window.localStorage.getItem(DEVICE_HOME_KEY);
  } catch {
    // Sem armazenamento: segue a regra pela função.
  }
  if (preferred === "/pesagem" && permissions.includes(Permissions.Weighing)) return "/pesagem";
  if (kind === "staff" && permissions.includes(Permissions.CashOperate)) return "/caixa";
  if (kind === "staff" && permissions.includes(Permissions.Weighing)) return "/pesagem";
  return "/inicio";
}
