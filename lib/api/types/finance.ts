import { IsoDateTime } from "./common";

export type CategoryKey = "staff" | "gas" | "rent" | "utilities" | "purchases" | "maintenance" | "taxes" | "other" | "other_income";

export type FinancialCategory = {
  id: string;
  name: string;
  type: "income" | "expense";
  categoryGroup: string;
  systemKey: CategoryKey | null;
  active: boolean;
};

/** Os 8 tipos da tela "Lançar despesa" (FN-11), na ordem dos botões. */
export const EXPENSE_KEYS: CategoryKey[] = ["staff", "gas", "rent", "utilities", "purchases", "maintenance", "taxes", "other"];

export type FinancePaymentMethod = "cash" | "cash_drawer" | "pix" | "debit" | "credit" | "boleto" | "other";

export const FINANCE_PAYMENT_LABELS: Record<FinancePaymentMethod, string> = {
  pix: "Pix",
  cash: "Dinheiro",
  cash_drawer: "Dinheiro do caixa",
  debit: "Débito",
  credit: "Crédito",
  boleto: "Boleto",
  other: "Outra",
};

export type SaveEntryPayload = {
  type: "income" | "expense";
  categoryId: string;
  description: string;
  amountCents: number;
  competenceDate: string;
  dueDate?: string | null;
  supplierId?: string | null;
  paid: boolean;
  paymentMethod: FinancePaymentMethod | null;
};

export type FinancialEntry = {
  id: string;
  type: "income" | "expense";
  categoryId: string;
  categoryName: string | null;
  description: string;
  amountCents: number;
  competenceDate: string;
  paidAt: IsoDateTime | null;
  status: "pending" | "paid" | "canceled";
  paymentMethod: FinancePaymentMethod | null;
  origin: string;
  createdAt: IsoDateTime;
};

export type CashflowItem = {
  kind: "income" | "expense";
  source: "payment" | "entry";
  id: string;
  date: string;
  at: IsoDateTime;
  description: string;
  method: string | null;
  amountCents: number;
  categoryName: string | null;
  categoryKey: CategoryKey | null;
  status: "pending" | "paid";
};

export type Cashflow = {
  from: string;
  to: string;
  incomeCents: number;
  salesCents: number;
  expenseCents: number;
  pendingExpenseCents: number;
  balanceCents: number;
  items: CashflowItem[];
};

export type SaveRecurringPayload = { categoryId: string; description: string; amountCents: number; dayOfMonth: number; active?: boolean };
