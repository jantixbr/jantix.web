import { IsoDateTime } from "./common";
import { InvoiceStatus, SubscriptionStatus } from "./billing";

/** Administração da Jantix (09-administracao.md). */
export type AdminOverview = {
  active: number;
  trialing: number;
  pastDue: number;
  suspended: number;
  canceled: number;
  mrrCents: number;
  openAmountCents: number;
  tabsToday: number;
};

export type AdminEstablishment = {
  id: string;
  tradeName: string;
  city: string | null;
  state: string | null;
  createdAt: IsoDateTime;
  subscriptionStatus: SubscriptionStatus | null;
  trialEndsAt: IsoDateTime | null;
  currentPeriodEnd: IsoDateTime | null;
  billingStatus: InvoiceStatus | null;
  openAmountCents: number;
  lastUsedAt: IsoDateTime | null;
};

export type AdminInvoice = {
  id: string;
  establishmentId: string;
  tradeName: string;
  amountCents: number;
  dueDate: string;
  status: InvoiceStatus;
  method: string | null;
  paidAt: IsoDateTime | null;
  periodStart: IsoDateTime;
};

export type AdminAction = {
  id: number;
  adminName: string;
  establishmentId: string | null;
  tradeName: string | null;
  action: "support_access" | "extend_trial" | "reactivate";
  reason: string;
  details: string;
  createdAt: IsoDateTime;
};

export const ADMIN_ACTION_LABELS: Record<AdminAction["action"], string> = {
  support_access: "Abriu os dados",
  extend_trial: "Estendeu o teste",
  reactivate: "Reativou a conta",
};

export type AdminEstablishmentDetail = {
  id: string;
  tradeName: string;
  legalName: string | null;
  document: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  status: string;
  createdAt: IsoDateTime;
  lastUsedAt: IsoDateTime | null;
  staffCount: number;
  tabsLast30Days: number;
  owners: { name: string; email: string; phone: string | null; lastLoginAt: IsoDateTime | null }[];
  subscription: {
    planName: string;
    priceCents: number;
    status: SubscriptionStatus;
    trialEndsAt: IsoDateTime | null;
    currentPeriodStart: IsoDateTime;
    currentPeriodEnd: IsoDateTime;
    cancelAtPeriodEnd: boolean;
    paymentMethod: string | null;
    statusChangedAt: IsoDateTime;
    everPaid: boolean;
  } | null;
  invoices: AdminInvoice[];
  supportLog: AdminAction[];
};
