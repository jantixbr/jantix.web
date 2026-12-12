"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useSession } from "@/components/session/session-provider";
import { Dialog } from "@/components/ui/dialog";
import { ClockIcon, LockIcon, PixIcon, XIcon } from "@/components/ui/icons";
import { Subscription } from "@/lib/api/types/billing";
import { billingKeys, BillingService } from "@/lib/services/BillingService";

import { PayInvoice } from "./pay-invoice";

/** Suporte (AS-26): NEXT_PUBLIC_SUPPORT_URL (ex.: https://wa.me/5562…); sem ela, o e-mail do suporte. */
const SUPPORT_URL = process.env.NEXT_PUBLIC_SUPPORT_URL ?? "mailto:suporte@jantix.com.br";
const DAY = 86_400_000;

function daysLeft(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / DAY));
}

/**
 * Avisos da assinatura no topo da gestão (AS-23, AS-24, AS-26):
 * - Em teste, nos últimos 3 dias: faixa azul com "Escolher o pagamento". Pode ser fechada (volta no dia seguinte).
 * - Pendente: faixa âmbar com "Pagar agora com Pix". Não fecha. Tudo continua funcionando.
 * - Suspensa ou cancelada: "Sua conta está pausada", com pagar e falar com o suporte. Modo leitura (RG-07): dá para
 *   consultar tudo; o turno que já estava aberto termina normalmente.
 * Quem não cuida da assinatura (billing.manage) vê só o recado para avisar o responsável.
 */
export function SubscriptionNotice({ manager }: { manager: boolean }) {
  const subscription = useQuery({
    queryKey: billingKeys.subscription,
    queryFn: () => BillingService.subscription(),
    staleTime: 5 * 60_000,
    refetchInterval: (query) => (query.state.data && !query.state.data.canOperate ? 60_000 : false),
  });
  const s = subscription.data;
  const [paying, setPaying] = useState(false);

  if (!s) return null;

  return (
    <>
      {s.status === "trialing" && manager && <TrialBanner subscription={s} />}
      {s.status === "past_due" && (
        <div role="status" className="mb-6 flex items-center gap-4 rounded-2xl bg-support-ambar-bg px-5 py-4 text-support-ambar">
          <LockIcon className="size-5 shrink-0" />
          <p className="flex-1 text-sm font-semibold">
            {manager
              ? "Não conseguimos cobrar a mensalidade. Tudo continua funcionando, mas pague para não pausar a conta."
              : "A assinatura da casa está com pagamento pendente. Avise o responsável."}
          </p>
          {manager && s.openInvoice && (
            <Button onClick={() => setPaying(true)} className="shrink-0">
              <PixIcon className="size-4" /> Pagar agora com Pix
            </Button>
          )}
        </div>
      )}
      {(s.status === "suspended" || s.status === "canceled") && (
        <div role="alert" className="mb-6 flex items-start gap-4 rounded-2xl bg-white px-6 py-5 ring-1 ring-inset ring-gray-500">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-support-red/10 text-support-red">
            <LockIcon className="size-5" />
          </span>
          <div className="flex-1">
            <p className="font-display text-xl">{s.status === "canceled" ? "A assinatura foi cancelada" : "Sua conta está pausada"}</p>
            <p className="text-sm text-gray-700">
              Os dados estão guardados e dá para consultar tudo. Não dá para abrir caixa, comandas nem lançar pedidos; o turno que já
              estava aberto termina normalmente. {manager ? "Assim que o pagamento cair, tudo volta a funcionar." : "Avise o responsável."}
            </p>
            {manager && (
              <div className="mt-4 flex flex-wrap gap-3">
                {s.openInvoice ? (
                  <Button onClick={() => setPaying(true)}><PixIcon className="size-4" /> Pagar agora</Button>
                ) : (
                  <Link href="/assinatura" className="inline-flex h-10 items-center rounded-xl bg-black-800 px-4 text-sm font-semibold text-white hover:bg-black-700">
                    Ver a assinatura
                  </Link>
                )}
                <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
                  Falar com o suporte
                </a>
              </div>
            )}
          </div>
        </div>
      )}
      {paying && s.openInvoice && (
        <Dialog title="Pagar a mensalidade" onClose={() => setPaying(false)}>
          <PayInvoice invoice={s.openInvoice} />
        </Dialog>
      )}
    </>
  );
}

/** AS-23: só nos últimos 3 dias do teste; fechar esconde até o dia seguinte. */
function TrialBanner({ subscription }: { subscription: Subscription }) {
  const end = subscription.trialEndsAt ?? subscription.currentPeriodEnd;
  const left = daysLeft(end);
  const { session } = useSession();
  // Por estabelecimento: fechar o aviso de uma casa não esconde o de outra no mesmo navegador.
  const key = `jx_trial_banner_${session?.establishmentId ?? ""}_${new Date().toISOString().slice(0, 10)}`;
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(key) === "1");
    } catch {
      setHidden(false);
    }
  }, [key]);

  if (left > 3 || hidden || subscription.paymentMethod) return null;

  function close() {
    setHidden(true);
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      // Sem armazenamento: some só nesta tela.
    }
  }

  return (
    <div role="status" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-support-blue-bg px-4 py-4 text-support-blue sm:px-5">
      <ClockIcon className="size-5 shrink-0" />
      <p className="min-w-0 flex-1 basis-56 text-sm font-semibold">
        {left === 0 ? "O teste grátis termina hoje." : `Faltam ${left} ${left === 1 ? "dia" : "dias"} de teste grátis.`} Escolha como pagar para continuar sem pausa.
      </p>
      <Link href="/assinatura" className="inline-flex h-10 shrink-0 items-center rounded-xl bg-support-blue px-4 text-sm font-semibold text-white hover:opacity-90">
        Escolher o pagamento
      </Link>
      <button type="button" onClick={close} aria-label="Fechar aviso" className="rounded-lg p-1.5 hover:bg-white/60">
        <XIcon className="size-5" />
      </button>
    </div>
  );
}
