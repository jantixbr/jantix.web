"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { Logo } from "@/components/logo";
import { useSession } from "@/components/session/session-provider";
import { TvStatus } from "@/components/tv/tv-status";
import { BanknoteIcon, BoxIcon, CardIcon, ChartIcon, HomeIcon, ListIcon, LogOutIcon, ReceiptIcon, SettingsIcon, ShieldIcon, TrendIcon, UserCogIcon, UsersIcon } from "@/components/ui/icons";
import { Permissions } from "@/lib/api/types/session";
import { MeService } from "@/lib/services/MeService";

import { SubscriptionNotice } from "@/components/assinatura/subscription-notice";

import { roleLabel } from "./pin-panel";
import { cn } from "@/lib/utils";

/**
 * Menu lateral grafite (05-caixa.md). Cada função vê só o que pode (RG-02). Os itens entram aqui
 * conforme as telas ficam prontas. Lote 3: Estoque (com entrada e produção), Financeiro e Equipe. Lote 4: Assinatura.
 * Lote 6: Cardápio, Relatórios e Auditoria.
 */
const NAV = [
  { href: "/inicio", label: "Início", icon: HomeIcon, permissions: [] },
  { href: "/comandas", label: "Comandas", icon: ReceiptIcon, permissions: [Permissions.CashOperate, Permissions.ReportsView] },
  { href: "/caixa", label: "Caixa", icon: BanknoteIcon, permissions: [Permissions.CashOperate] },
  { href: "/cardapio", label: "Cardápio", icon: ListIcon, permissions: [Permissions.MenuManage] },
  { href: "/estoque", label: "Estoque", icon: BoxIcon, permissions: [Permissions.StockView, Permissions.StockMove, Permissions.StockManage] },
  { href: "/financeiro", label: "Financeiro", icon: ChartIcon, permissions: [Permissions.FinanceManage] },
  { href: "/relatorios", label: "Relatórios", icon: TrendIcon, permissions: [Permissions.ReportsView] },
  { href: "/equipe", label: "Equipe", icon: UserCogIcon, permissions: [Permissions.StaffManage] },
  { href: "/auditoria", label: "Auditoria", icon: ShieldIcon, permissions: [Permissions.AuditView] },
  { href: "/assinatura", label: "Assinatura", icon: CardIcon, permissions: [Permissions.BillingManage] },
  { href: "/configuracoes", label: "Configurações", icon: SettingsIcon, permissions: [Permissions.SettingsManage] },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isReady, session, signOut, can } = useSession();
  const me = useQuery({ queryKey: ["me"], queryFn: () => MeService.get(), enabled: !!session?.establishmentId, staleTime: 60_000 });
  const isStaff = session?.kind === "staff";

  useEffect(() => {
    if (!isReady) return;
    if (!session) {
      router.replace(`/entrar?next=${encodeURIComponent(pathname)}`);
    } else if (!session.establishmentId) {
      router.replace("/entrar");
    }
  }, [isReady, pathname, router, session]);

  if (!isReady || !session?.establishmentId) {
    return <TvStatus loading />;
  }

  return (
    <div className="grid min-h-dvh grid-cols-[248px_1fr] bg-gray-100">
      <aside className="sticky top-0 flex h-dvh flex-col gap-8 bg-black-800 px-4 py-6 text-white">
        <Logo variant="dark" className="ml-2 h-8 w-auto self-start" />
        <nav aria-label="Menu principal" className="flex flex-1 flex-col gap-1">
          {NAV.filter((item) => item.permissions.length === 0 || item.permissions.some((p) => can(p))).map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                  active ? "bg-black-700 text-white" : "text-gray-550 hover:bg-black-700 hover:text-white",
                )}
              >
                <item.icon className={cn("size-5", active && "text-signal-400")} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3 rounded-xl bg-black-700 px-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{me.data?.establishment?.tradeName ?? "…"}</p>
            <p className="truncate text-xs text-gray-550">
              {session.firstName}
              {session.roles.length > 0 && ` · ${roleLabel(session.roles)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => signOut().then(() => router.replace("/entrar"))}
            className="rounded-lg p-2 text-gray-550 hover:bg-black-600 hover:text-white"
            aria-label={isStaff ? "Trocar de usuário" : "Sair da conta"}
            title={isStaff ? "Trocar de usuário" : "Sair da conta"}
          >
            {isStaff ? <UsersIcon className="size-5" /> : <LogOutIcon className="size-5" />}
          </button>
        </div>
      </aside>
      <main className="min-w-0 px-10 py-8">
        <SubscriptionNotice manager={can(Permissions.BillingManage)} />
        {children}
      </main>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-8 flex items-end justify-between gap-6">
      <div className="min-w-0">
        <h1 className="font-display text-4xl">{title}</h1>
        {description && <p className="mt-1 text-gray-700">{description}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </header>
  );
}

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("rounded-2xl bg-white p-6 ring-1 ring-inset ring-gray-500", className)} {...props}>
      {children}
    </section>
  );
}
