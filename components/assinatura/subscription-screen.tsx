"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CardIcon, CheckIcon, PixIcon, ReceiptIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import {
  INVOICE_LABELS,
  Subscription,
  SUBSCRIPTION_LABELS,
  SUBSCRIPTION_METHOD_LABELS,
  SubscriptionPaymentMethod,
  SubscriptionStatus,
} from "@/lib/api/types/billing";
import { formatMoney } from "@/lib/money";
import { billingKeys, BillingService } from "@/lib/services/BillingService";
import { cn } from "@/lib/utils";

import { dueLabel, PayInvoice } from "./pay-invoice";

/** Gateway do navegador. Enquanto o gateway real não entra (fase 1), o cartão é o de teste do mock. */
const PROVIDER = process.env.NEXT_PUBLIC_BILLING_PROVIDER ?? "mock";

const date = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—");
const month = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

const STATUS_TONE: Record<SubscriptionStatus, string> = {
  trialing: "bg-support-blue-bg text-support-blue",
  active: "bg-support-green/10 text-support-green",
  past_due: "bg-support-ambar-bg text-support-ambar",
  suspended: "bg-support-red/10 text-support-red",
  canceled: "bg-gray-300 text-gray-800",
};

/**
 * Assinatura (AS-18 a AS-22): plano, situação e desde quando; próxima cobrança com data, valor e forma;
 * fatura em aberto com Pix; troca da forma de pagamento; histórico com recibo; cancelar (vale no fim do mês pago,
 * dá para desfazer até lá). A situação só muda pelo gateway ou pela rotina (AS-29): a tela nunca muda sozinha.
 */
export function SubscriptionScreen() {
  const queryClient = useQueryClient();
  const subscription = useQuery({ queryKey: billingKeys.subscription, queryFn: () => BillingService.subscription() });
  const invoices = useQuery({ queryKey: billingKeys.invoices, queryFn: () => BillingService.invoices() });
  const [choosing, setChoosing] = useState(false);
  const [canceling, setCanceling] = useState(false);

  const setSubscription = (data: Subscription) => {
    queryClient.setQueryData(billingKeys.subscription, data);
    queryClient.invalidateQueries({ queryKey: billingKeys.invoices });
    queryClient.invalidateQueries({ queryKey: ["me"] });
  };

  const resume = useMutation({ mutationFn: () => BillingService.resume(), onSuccess: setSubscription });

  const s = subscription.data;

  return (
    <>
      <PageHeader title="Assinatura" description="O plano da casa, a cobrança e o histórico de pagamentos." />
      {subscription.error && <Notice tone="error" className="mb-6">{parseApiError(subscription.error).firstMessage()}</Notice>}
      {subscription.isLoading && <p className="text-gray-700">Carregando…</p>}

      {s && (
        <div className="grid max-w-6xl items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex flex-col gap-6">
            <Card className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-gray-700">Plano</p>
                  <p className="font-display text-3xl">{s.planName}</p>
                  <p className="text-gray-700">{formatMoney(s.priceCents)} por mês · tudo incluso</p>
                </div>
                <div className="sm:text-right">
                  <span className={cn("inline-flex rounded-full px-3 py-1.5 text-sm font-bold", STATUS_TONE[s.status])}>{SUBSCRIPTION_LABELS[s.status]}</span>
                  {s.statusChangedAt && <p className="mt-1 text-sm text-gray-700">desde {date(s.statusChangedAt)}</p>}
                </div>
              </div>

              {s.cancelAtPeriodEnd && s.status !== "canceled" && (
                <Notice tone="warning">
                  A assinatura termina em {date(s.currentPeriodEnd)}. Até lá tudo funciona e dá para desfazer. Depois, os dados ficam guardados por 90 dias.
                </Notice>
              )}

              <dl className="grid gap-4 border-t sm:grid-cols-3 border-gray-400 pt-5">
                <div>
                  <dt className="text-sm text-gray-700">{s.status === "trialing" ? "Teste termina em" : s.cancelAtPeriodEnd ? "Termina em" : "Próxima cobrança"}</dt>
                  <dd className="font-display text-2xl">{date(s.status === "trialing" ? s.trialEndsAt ?? s.currentPeriodEnd : s.currentPeriodEnd)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-700">Valor</dt>
                  <dd className="font-display text-2xl tabular-nums">{s.cancelAtPeriodEnd ? "—" : formatMoney(s.priceCents)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-700">Forma de pagamento</dt>
                  <dd className="font-semibold">{s.paymentMethod?.label ?? "Ainda não escolhida"}</dd>
                  <button type="button" onClick={() => setChoosing(true)} className="text-sm font-semibold underline">
                    {s.paymentMethod ? "Trocar" : "Escolher"}
                  </button>
                </div>
              </dl>

              <div className="flex justify-end gap-3">
                {s.cancelAtPeriodEnd && s.status !== "canceled" ? (
                  <Button variant="secondary" loading={resume.isPending} onClick={() => resume.mutate()}>Desfazer cancelamento</Button>
                ) : s.status !== "canceled" ? (
                  <Button variant="danger" onClick={() => setCanceling(true)}>Cancelar assinatura</Button>
                ) : null}
              </div>
              {resume.error && <Notice tone="error">{parseApiError(resume.error).firstMessage()}</Notice>}
            </Card>

            <Card className="p-0">
              <h2 className="p-5 pb-3 font-display text-xl">Histórico de pagamentos</h2>
              {invoices.error && <Notice tone="error" className="mx-5 mb-5">{parseApiError(invoices.error).firstMessage()}</Notice>}
              <div className="overflow-x-auto"><table className="w-full text-sm min-w-[36rem]">
                <thead>
                  <tr className="border-y border-gray-400 text-left text-xs uppercase tracking-wide text-gray-700">
                    <th className="px-5 py-3 font-semibold">Mês</th>
                    <th className="py-3 font-semibold">Data</th>
                    <th className="py-3 font-semibold">Forma</th>
                    <th className="py-3 text-right font-semibold">Valor</th>
                    <th className="py-3 pl-6 font-semibold">Situação</th>
                    <th className="px-5 py-3 text-right font-semibold"><span className="sr-only">Recibo</span></th>
                  </tr>
                </thead>
                <tbody>
                  {(invoices.data?.items ?? []).map((invoice) => (
                    <tr key={invoice.id} className="border-b border-gray-400 last:border-0">
                      <td className="px-5 py-3 font-semibold capitalize">{month(invoice.periodStart)}</td>
                      <td className="py-3 text-gray-700">{invoice.paidAt ? date(invoice.paidAt) : `vence ${dueLabel(invoice.dueDate)}`}</td>
                      <td className="py-3 text-gray-700">{invoice.method ? SUBSCRIPTION_METHOD_LABELS[invoice.method as SubscriptionPaymentMethod] ?? invoice.method : "—"}</td>
                      <td className="py-3 text-right font-semibold tabular-nums">{formatMoney(invoice.amountCents)}</td>
                      <td className="py-3 pl-6">{INVOICE_LABELS[invoice.status] ?? invoice.status}</td>
                      <td className="px-5 py-3 text-right">
                        {invoice.paymentUrl && (
                          <a href={invoice.paymentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold underline">
                            <ReceiptIcon className="size-4" /> {invoice.status === "paid" ? "Recibo" : "Fatura"}
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                  {invoices.data?.items.length === 0 && (
                    <tr><td colSpan={6} className="px-5 py-6 text-gray-700">Nenhuma cobrança ainda. No teste de 14 dias não se paga nada.</td></tr>
                  )}
                </tbody>
              </table></div>
            </Card>
          </div>

          <div className="flex flex-col gap-6">
            {s.openInvoice ? (
              <Card className={cn("flex flex-col gap-4", s.status !== "trialing" && s.status !== "active" && "ring-2 ring-support-ambar")}>
                <h2 className="font-display text-xl">Pagar agora com Pix</h2>
                <PayInvoice invoice={s.openInvoice} />
              </Card>
            ) : (
              <Card className="flex flex-col gap-2">
                <h2 className="font-display text-xl">Tudo em dia</h2>
                <p className="text-sm text-gray-700">
                  {s.paymentMethod?.method === "card"
                    ? "A mensalidade é cobrada no cartão no dia do vencimento."
                    : "Quando a próxima mensalidade for gerada, o Pix aparece aqui."}
                </p>
              </Card>
            )}
          </div>
        </div>
      )}

      {s && choosing && <PaymentMethodDialog current={s} onClose={() => setChoosing(false)} onSaved={setSubscription} />}
      {s && canceling && <CancelDialog subscription={s} onClose={() => setCanceling(false)} onSaved={setSubscription} />}
    </>
  );
}

/** AS-20: Pix, boleto ou cartão. O cartão sai do componente do gateway como token; aqui, o de teste do mock. */
function PaymentMethodDialog({ current, onClose, onSaved }: { current: Subscription; onClose: () => void; onSaved: (s: Subscription) => void }) {
  const [method, setMethod] = useState<SubscriptionPaymentMethod>(current.paymentMethod?.method ?? "pix");
  const [testCard, setTestCard] = useState("4242");

  const save = useMutation({
    mutationFn: () => BillingService.setPaymentMethod(method, method === "card" ? `mock_card_${testCard}` : undefined),
    onSuccess: (data) => {
      onSaved(data);
      onClose();
    },
  });

  const options: { key: SubscriptionPaymentMethod; label: string; hint: string; icon: typeof PixIcon }[] = [
    { key: "pix", label: "Pix", hint: "Chega a cobrança todo mês para pagar no Pix.", icon: PixIcon },
    { key: "boleto", label: "Boleto", hint: "O boleto chega todo mês; leva até 3 dias úteis para compensar.", icon: ReceiptIcon },
    { key: "card", label: "Cartão de crédito", hint: "Cobra sozinho todo mês. Com mensalidade pendente, já cobra agora.", icon: CardIcon },
  ];

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  const cardReady = PROVIDER === "mock" ? /^\d{4}$/.test(testCard) : false;

  return (
    <Dialog title="Forma de pagamento" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Forma de pagamento" className="flex flex-col gap-2">
          {options.map((o) => (
            <button key={o.key} type="button" role="radio" aria-checked={method === o.key} onClick={() => setMethod(o.key)}
              className={cn("flex items-center gap-4 rounded-xl p-4 text-left ring-1 ring-inset ring-gray-450", method === o.key ? "bg-signal-100 ring-2 ring-black-800" : "bg-white hover:bg-gray-200")}>
              <o.icon className="size-6 shrink-0" />
              <span>
                <span className="block font-semibold">{o.label}</span>
                <span className="block text-sm text-gray-700">{o.hint}</span>
              </span>
            </button>
          ))}
        </div>

        {method === "card" && (
          PROVIDER === "mock" ? (
            <div className="flex flex-col gap-2 rounded-xl bg-gray-200 p-4">
              <label htmlFor="test-card" className="text-sm font-semibold">Cartão de teste: final</label>
              <input id="test-card" inputMode="numeric" maxLength={4} value={testCard} onChange={(e) => setTestCard(e.target.value.replace(/\D/g, ""))}
                className="h-12 w-32 rounded-xl border border-gray-450 bg-white px-4 font-semibold tracking-widest" />
              <p className="text-sm text-gray-700">
                Ambiente de teste: nenhum dado de cartão é pedido. O final 0002 simula cartão recusado. No ar, aqui entra o formulário seguro do gateway.
              </p>
            </div>
          ) : (
            <Notice tone="info">O cartão é digitado no formulário seguro do gateway de pagamento, que ainda não foi ligado nesta versão.</Notice>
          )
        )}

        {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>Voltar</Button>
          <Button type="submit" loading={save.isPending} disabled={method === "card" && !cardReady}>
            {!save.isPending && <CheckIcon className="size-4" />} Salvar forma
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** AS-22: confirmação do cancelamento, com o que acontece depois. */
function CancelDialog({ subscription, onClose, onSaved }: { subscription: Subscription; onClose: () => void; onSaved: (s: Subscription) => void }) {
  const cancel = useMutation({
    mutationFn: () => BillingService.cancel(),
    onSuccess: (data) => {
      onSaved(data);
      onClose();
    },
  });

  return (
    <Dialog title="Cancelar a assinatura?" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <ul className="flex list-disc flex-col gap-2 pl-5 text-gray-800">
          <li>Tudo funciona até {date(subscription.currentPeriodEnd)}, o fim do mês já pago. Não há cobrança nova.</li>
          <li>Até lá, dá para desfazer nesta tela.</li>
          <li>Depois, a casa fica em modo leitura e os dados ficam guardados por 90 dias.</li>
        </ul>
        {cancel.error && <Notice tone="error">{parseApiError(cancel.error).firstMessage()}</Notice>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>Manter assinatura</Button>
          <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>Cancelar assinatura</Button>
        </div>
      </div>
    </Dialog>
  );
}
