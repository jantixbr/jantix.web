import { IsoDateTime } from "./common";

/** Formas de pagamento (códigos da API, RG-30). */
export type PaymentMethod = "pix" | "cash" | "debit" | "credit" | "voucher" | "other";

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  pix: "Pix",
  cash: "Dinheiro",
  debit: "Débito",
  credit: "Crédito",
  voucher: "Vale-refeição",
  other: "Outra",
};

export type MethodTotal = { method: PaymentMethod; amountCents: number; count: number };
export type MethodCount = { method: PaymentMethod; expectedCents: number; countedCents: number | null; differenceCents: number | null };

export type CashMovement = {
  id: string;
  type: "withdrawal" | "deposit" | "expense";
  amountCents: number;
  reason: string;
  staffMemberId: string | null;
  staffName: string | null;
  createdAt: IsoDateTime;
};

export type CashSession = {
  id: string;
  registerId: string;
  businessDate: string;
  status: "open" | "closed";
  openedBy: string | null;
  openedByName: string | null;
  openedAt: IsoDateTime;
  openingAmountCents: number;
  closedBy: string | null;
  closedByName: string | null;
  closedAt: IsoDateTime | null;
  expectedCashCents: number;
  countedCashCents: number | null;
  differenceCents: number | null;
  totalReceivedCents: number;
  closedTabs: number;
  withdrawalsCents: number;
  depositsCents: number;
  expensesCents: number;
  totals: MethodTotal[];
  counts: MethodCount[];
  movements: CashMovement[];
  notes: string | null;
};

export type PaymentInput = { method: PaymentMethod; amountCents: number; receivedCents: number | null; externalRef: string | null };

export type PaymentResult = {
  paymentGroupId: string;
  amountCents: number;
  changeCents: number;
  tabs: { tabId: string; comandaNumber: number; totalCents: number; paidCents: number; closed: boolean }[];
};

export type TabPayment = {
  id: string;
  method: PaymentMethod;
  amountCents: number;
  receivedCents: number | null;
  changeCents: number;
  receivedByName: string | null;
  createdAt: IsoDateTime;
};
