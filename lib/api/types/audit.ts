import { IsoDateTime } from "@/lib/api/types/common";

export type AuditAction =
  | "item_canceled"
  | "discount_applied"
  | "tab_canceled"
  | "tab_reopened"
  | "lost_comanda"
  | "items_transferred"
  | "tabs_merged"
  | "cash_opened"
  | "cash_closed"
  | "cash_difference"
  | "cash_withdrawal"
  | "stock_adjusted"
  | "price_changed"
  | "tabs_paid_together"
  | "stock_produced"
  | "staff_paid"
  | "staff_adjustment"
  | "staff_adjustment_deleted";

export const AUDIT_LABELS: Record<AuditAction, string> = {
  item_canceled: "Item cancelado",
  discount_applied: "Desconto",
  tab_canceled: "Comanda cancelada",
  tab_reopened: "Comanda reaberta",
  lost_comanda: "Comanda perdida",
  items_transferred: "Itens transferidos",
  tabs_merged: "Comandas juntadas",
  cash_opened: "Caixa aberto",
  cash_closed: "Caixa fechado",
  cash_difference: "Diferença de caixa",
  cash_withdrawal: "Sangria ou suprimento",
  stock_adjusted: "Ajuste de estoque",
  price_changed: "Preço alterado",
  tabs_paid_together: "Comandas pagas juntas",
  stock_produced: "Produção",
  staff_paid: "Pagamento da equipe",
  staff_adjustment: "Vale ou extra",
  staff_adjustment_deleted: "Vale ou extra apagado",
};

/** EQ-21. data é o JSON da ação; o motivo vem em "reason". */
export type AuditEntry = {
  id: number;
  action: AuditAction;
  entity: string;
  entityId: string | null;
  staffMemberId: string | null;
  userId: string | null;
  approvedBy: string | null;
  data: string | null;
  createdAt: IsoDateTime;
  actorName: string | null;
  approvedByName: string | null;
  entityName: string | null;
};
