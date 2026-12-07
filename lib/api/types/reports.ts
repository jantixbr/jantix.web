import { IsoDate } from "@/lib/api/types/common";

export type SalesSummary = {
  closedTabs: number;
  openTabs: number;
  canceledTabs: number;
  subtotalCents: number;
  discountCents: number;
  serviceFeeCents: number;
  extraFeeCents: number;
  totalCents: number;
  averageTicketCents: number;
};

export type AmountByLabel = { label: string; amountCents: number };
export type ProductSales = { productName: string; quantity: number; totalCents: number };
export type DaySummary = { businessDate: IsoDate; closedTabs: number; totalCents: number; averageTicketCents: number; salesCostCents: number };
export type CategoryAmount = { categoryName: string; categoryGroup: string; amountCents: number; paidCents: number };

/** GET /reports/period (FN-20 a FN-24). Datas = dias operacionais (RG-29). */
export type PeriodReport = {
  from: IsoDate;
  to: IsoDate;
  sales: SalesSummary;
  days: DaySummary[];
  payments: AmountByLabel[];
  topProducts: ProductSales[];
  salesCostCents: number;
  lossCostCents: number;
  grossMarginCents: number;
  expenses: CategoryAmount[];
  expensesCents: number;
  otherIncomeCents: number;
  resultCents: number;
};
