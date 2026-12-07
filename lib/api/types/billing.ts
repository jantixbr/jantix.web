import { IsoDateTime } from "./common";

/** RG-30: código na API → nome na tela. */
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "suspended" | "canceled";

export const SUBSCRIPTION_LABELS: Record<SubscriptionStatus, string> = {
  trialing: "Em teste",
  active: "Ativa",
  past_due: "Pendente",
  suspended: "Suspensa",
  canceled: "Cancelada",
};

export type SubscriptionPaymentMethod = "pix" | "boleto" | "card";

export const SUBSCRIPTION_METHOD_LABELS: Record<SubscriptionPaymentMethod, string> = { pix: "Pix", boleto: "Boleto", card: "Cartão de crédito" };

export type InvoiceStatus = "open" | "paid" | "failed" | "void";

export const INVOICE_LABELS: Record<InvoiceStatus, string> = { open: "Em aberto", paid: "Paga", failed: "Falhou", void: "Cancelada" };

export type Invoice = {
  id: string;
  amountCents: number;
  periodStart: IsoDateTime;
  periodEnd: IsoDateTime;
  dueDate: string;
  status: InvoiceStatus;
  method: string | null;
  paidAt: IsoDateTime | null;
  /** Página da fatura no gateway (pagar, boleto, recibo). */
  paymentUrl: string | null;
  /** Pix copia e cola. */
  pixQrCode: string | null;
};

export type Subscription = {
  planId: string;
  planName: string;
  priceCents: number;
  status: SubscriptionStatus;
  canOperate: boolean;
  trialEndsAt: IsoDateTime | null;
  currentPeriodStart: IsoDateTime;
  currentPeriodEnd: IsoDateTime;
  cancelAtPeriodEnd: boolean;
  openInvoice: Invoice | null;
  paymentMethod: { method: SubscriptionPaymentMethod; label: string } | null;
  statusChangedAt: IsoDateTime | null;
};
