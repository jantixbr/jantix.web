"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect } from "react";

import { Logo } from "@/components/logo";
import { sessionIdentity, useSession } from "@/components/session/session-provider";
import { TvStatus } from "@/components/tv/tv-status";
import { BanknoteIcon, BoxIcon, CardIcon, ChartIcon, HomeIcon, ListIcon, LogOutIcon, ReceiptIcon, ScaleIcon, SettingsIcon, ShieldIcon, TrendIcon, UserCogIcon, UsersIcon } from "@/components/ui/icons";
import { Permissions } from "@/lib/api/types/session";
import { MeService } from "@/lib/services/MeService";

import { SubscriptionNotice } from "@/components/assinatura/subscription-notice";
import { SideLayout, sideLinkClass } from "@/components/ui/side-layout";

import { roleLabel } from "./pin-panel";
import { cn } from "@/lib/utils";

/**
 * Menu lateral grafite (05-caixa.md). Cada função vê só o que pode (RG-02). Os itens entram aqui
 * conforme as telas ficam prontas. Lote 3: Estoque (com entrada e produção), Financeiro e Equipe. Lote 4: Assinatura.
 * Lote 6: Cardápio, Relatórios e Auditoria. Pesagem no balcão (tablet ao lado da balança, PS-01 a PS-08).
 */
const NAV = [
  { href: "/inicio", label: "Início", icon: HomeIcon, permissions: [] },
  { href: "/comandas", label: "Comandas", icon: ReceiptIcon, permissions: [Permissions.CashOperate, Permissions.ReportsView] },
  { href: "/caixa", label: "Caixa", icon: BanknoteIcon, permissions: [Permissions.CashOperate] },
  { href: "/pesagem", label: "Pesagem", icon: ScaleIcon, permissions: [Permissions.Weighing] },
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

  const items = NAV.filter((item) => item.permissions.length === 0 || item.permissions.some((p) => can(p)));
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <SideLayout
      brand={<Logo variant="dark" className="ml-2 h-8 w-auto" />}
      mobileBrand={<Logo className="h-7 w-auto" />}
      title={items.find((item) => isActive(item.href))?.label}
      nav={
        <nav aria-label="Menu principal" className="flex flex-1 flex-col gap-1">
          {items.map((item) => {
            const active = isActive(item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={sideLinkClass(active)}>
                <item.icon className={cn("size-5", active && "text-signal-400")} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      }
      footer={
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
            className="flex size-11 items-center justify-center rounded-lg text-gray-550 hover:bg-black-600 hover:text-white"
            aria-label={isStaff ? "Trocar de usuário" : "Sair da conta"}
            title={isStaff ? "Trocar de usuário" : "Sair da conta"}
          >
            {isStaff ? <UsersIcon className="size-5" /> : <LogOutIcon className="size-5" />}
          </button>
        </div>
      }
    >
      <SubscriptionNotice manager={can(Permissions.BillingManage)} />
      {/* Outra conta ou outra casa: as telas remontam do zero, sem estado (seleção, rascunho) da sessão anterior. */}
      <Fragment key={sessionIdentity(session)}>{children}</Fragment>
    </SideLayout>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-end md:justify-between md:gap-6">
      <div className="min-w-0">
        <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 text-gray-700">{description}</p>}
      </div>
      {actions && <div className="min-w-0 md:shrink-0 [&>div]:flex-wrap">{actions}</div>}
    </header>
  );
}

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    // Padding menor no celular; se a tela define o próprio (ex.: p-0), ele vale em todos os tamanhos.
    <section className={cn("rounded-2xl bg-white ring-1 ring-inset ring-gray-500", !/(^|\s)p-\d/.test(className ?? "") && "p-4 sm:p-6", className)} {...props}>
      {children}
    </section>
  );
}
