"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { Logo } from "@/components/logo";
import { useSession } from "@/components/session/session-provider";
import { TvStatus } from "@/components/tv/tv-status";
import { SideLayout, sideLinkClass } from "@/components/ui/side-layout";
import { CardIcon, ChartIcon, HomeIcon, LockIcon, LogOutIcon } from "@/components/ui/icons";
import { SubscriptionStatus, SUBSCRIPTION_LABELS } from "@/lib/api/types/billing";
import { adminKeys, AdminService } from "@/lib/services/AdminService";
import { cn } from "@/lib/utils";

/** AD-07: Visão geral, Restaurantes, Cobranças, Suporte. */
const NAV = [
  { href: "/admin", label: "Visão geral", icon: ChartIcon },
  { href: "/admin/restaurantes", label: "Restaurantes", icon: HomeIcon },
  { href: "/admin/cobrancas", label: "Cobranças", icon: CardIcon },
  { href: "/admin/suporte", label: "Suporte", icon: LockIcon },
];

/**
 * Moldura da área da equipe da Jantix (AD-01). Precisa de uma sessão de conta e da confirmação do superadmin pela API
 * (GET /admin/me); qualquer outra sessão volta para /admin/entrar. Quem protege os dados é a API, que confere de novo a cada chamada.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isReady, session, signOut } = useSession();
  const check = useQuery({ queryKey: adminKeys.check, queryFn: () => AdminService.check(), enabled: !!session && session.kind !== "staff", retry: false, staleTime: 5 * 60_000 });

  useEffect(() => {
    if (!isReady) return;
    if (!session || session.kind === "staff" || check.isError) {
      router.replace(`/admin/entrar?next=${encodeURIComponent(pathname)}`);
    }
  }, [check.isError, isReady, pathname, router, session]);

  if (!isReady || !session || !check.isSuccess) {
    return <TvStatus loading />;
  }

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <SideLayout
      brand={
        <div className="flex items-center gap-2 px-2">
          <Logo variant="dark" className="h-8 w-auto" />
          <AdminTag />
        </div>
      }
      mobileBrand={
        <div className="flex items-center gap-2">
          <Logo className="h-7 w-auto" />
          <AdminTag />
        </div>
      }
      title={NAV.find((item) => isActive(item.href))?.label}
      nav={
        <nav className="flex flex-1 flex-col gap-1" aria-label="Administração">
          {NAV.map((item) => {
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
            <p className="truncate text-sm font-semibold">{session.firstName}</p>
            <p className="truncate text-xs text-gray-550">Equipe Jantix</p>
          </div>
          <button type="button" onClick={() => signOut().then(() => router.replace("/admin/entrar"))} aria-label="Sair" title="Sair"
            className="flex size-11 items-center justify-center rounded-lg text-gray-550 hover:bg-black-600 hover:text-white">
            <LogOutIcon className="size-5" />
          </button>
        </div>
      }
    >
      {children}
    </SideLayout>
  );
}

function AdminTag() {
  return <span className="rounded-md bg-signal-500 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-black-900">Admin</span>;
}

const STATUS_TONE: Record<SubscriptionStatus, string> = {
  trialing: "bg-support-blue-bg text-support-blue",
  active: "bg-support-green/10 text-support-green",
  past_due: "bg-support-ambar-bg text-support-ambar",
  suspended: "bg-support-red/10 text-support-red",
  canceled: "bg-gray-400 text-gray-800",
};

export function StatusBadge({ status }: { status: SubscriptionStatus | null }) {
  if (!status) return <span className="text-gray-700">Sem assinatura</span>;
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-bold", STATUS_TONE[status])}>{SUBSCRIPTION_LABELS[status]}</span>;
}

export const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—");

export function ago(iso: string | null | undefined) {
  if (!iso) return "Nunca";
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 60) return minutes <= 1 ? "Agora" : `Há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Há ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "Ontem" : `Há ${days} dias`;
}
