"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { CheckIcon, PixIcon } from "@/components/ui/icons";
import { Invoice } from "@/lib/api/types/billing";
import { formatMoney } from "@/lib/money";

/** Data de vencimento "2026-12-10" → "10/12". */
export function dueLabel(date: string) {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}

/**
 * Pagar a fatura aberta com Pix (AS-24, AS-26): o copia e cola e o link da fatura no gateway.
 * Quem confirma o pagamento é o gateway (webhook); a tela só atualiza depois.
 */
export function PayInvoice({ invoice }: { invoice: Invoice }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!invoice.pixQrCode) return;
    try {
      await navigator.clipboard.writeText(invoice.pixQrCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <span className="text-gray-700">Mensalidade · vence {dueLabel(invoice.dueDate)}</span>
        <span className="font-display text-3xl tabular-nums">{formatMoney(invoice.amountCents)}</span>
      </div>
      {invoice.pixQrCode ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`pix-${invoice.id}`} className="text-sm font-semibold">Pix copia e cola</label>
          <textarea id={`pix-${invoice.id}`} readOnly value={invoice.pixQrCode} rows={3}
            className="resize-none rounded-xl border border-gray-450 bg-gray-100 p-3 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
          <Button type="button" onClick={copy}>
            {copied ? <CheckIcon className="size-5" /> : <PixIcon className="size-5" />} {copied ? "Código copiado" : "Copiar código do Pix"}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-gray-700">Esta fatura não tem Pix. Use o link para pagar.</p>
      )}
      {invoice.paymentUrl && (
        <a href={invoice.paymentUrl} target="_blank" rel="noopener noreferrer" className="text-center text-sm font-semibold underline">
          Abrir a fatura (boleto e outras formas)
        </a>
      )}
      <p className="text-sm text-gray-700">Assim que o pagamento cair, a situação muda sozinha. Pode levar alguns minutos.</p>
    </div>
  );
}
