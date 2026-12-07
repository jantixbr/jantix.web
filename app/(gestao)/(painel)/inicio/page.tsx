"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { useSession } from "@/components/session/session-provider";
import { useCurrentSession } from "@/components/caixa/shared";
import { ArrowRightIcon, BanknoteIcon, SettingsIcon, TvIcon } from "@/components/ui/icons";
import { MeService } from "@/lib/services/MeService";
import { formatMoney, formatTime } from "@/lib/money";
import { Permissions } from "@/lib/api/types/session";
import { greeting, useNow } from "@/lib/time";

/** Início: situação do caixa e as telas da casa. Os números do dia entram com os relatórios (lote 3). */
export default function InicioPage() {
  const now = useNow(60_000);
  const { session, can } = useSession();
  const cashier = can(Permissions.CashOperate);

  return (
    <>
      <PageHeader title={`${greeting(now)}, ${session?.firstName ?? ""}!`} description="Prepare as telas da casa antes de abrir." />

      {can(Permissions.SettingsManage) && <OnboardingBanner />}

      <div className="grid gap-6 lg:grid-cols-2">
        {cashier && <CashCard />}
        <Card>
          <div className="flex items-start gap-4">
            <span className="flex size-12 items-center justify-center rounded-xl bg-signal-100 text-signal-600">
              <TvIcon className="size-6" />
            </span>
            <div className="flex flex-col gap-2">
              <h2 className="text-lg font-bold">Telas grandes</h2>
              <p className="text-gray-700">
                Abra <strong>/tv</strong> no navegador da TV da churrasqueira, da cozinha ou do painel do cliente e digite o código de pareamento.
              </p>
              {can(Permissions.SettingsManage) && (
                <Link href="/configuracoes#aparelhos" className="font-semibold text-signal-600 underline">
                  Gerar código de pareamento
                </Link>
              )}
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}

function CashCard() {
  const current = useCurrentSession();
  const open = current.data;

  return (
    <Card>
      <div className="flex items-start gap-4">
        <span className="flex size-12 items-center justify-center rounded-xl bg-signal-100 text-signal-600">
          <BanknoteIcon className="size-6" />
        </span>
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">Caixa</h2>
          {current.isLoading ? (
            <p className="text-gray-700">Carregando…</p>
          ) : open ? (
            <p className="text-gray-700">
              Aberto às {formatTime(open.openedAt)}{open.openedByName ? ` por ${open.openedByName}` : ""}. Vendido no turno: <strong>{formatMoney(open.totalReceivedCents)}</strong> em {open.closedTabs} comandas.
            </p>
          ) : (
            <p className="text-gray-700">Fechado. Abra o turno antes de receber as comandas.</p>
          )}
          <Link href="/caixa" className="font-semibold text-signal-600 underline">{open ? "Ir para o caixa" : "Abrir o caixa"}</Link>
        </div>
      </div>
    </Card>
  );
}

/** AS-08, AS-11: o dono volta para o assistente de onde parou. */
function OnboardingBanner() {
  const me = useQuery({ queryKey: ["me"], queryFn: () => MeService.get(), staleTime: 60_000 });
  const onboarding = me.data?.onboarding;
  if (!onboarding || onboarding.completed) return null;

  return (
    <Link href="/configuracao-inicial" className="mb-6 flex items-center gap-4 rounded-2xl bg-black-800 px-6 py-5 text-white hover:bg-black-700">
      <span className="flex size-12 items-center justify-center rounded-xl bg-black-700 text-signal-400">
        <SettingsIcon className="size-6" />
      </span>
      <div className="flex-1">
        <p className="font-display text-xl">Termine de configurar a casa</p>
        <p className="text-sm text-gray-550">
          {onboarding.step > 1 ? `Você parou no passo ${onboarding.step} de 5.` : "Cinco passos: restaurante, comandas, cardápio, estoque e equipe."}
        </p>
      </div>
      <ArrowRightIcon className="size-6" />
    </Link>
  );
}
