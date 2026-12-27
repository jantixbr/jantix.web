import { IsoDateTime } from "./common";
import { PaymentMethod } from "./cash";

export type StationKind = "grill" | "kitchen" | "bar" | "other";
export type ItemStatus = "pending" | "preparing" | "ready" | "delivered" | "canceled";

export type Station = {
  id: string;
  name: string;
  kind: StationKind;
  sortOrder: number;
  active: boolean;
};

export type QueueItem = {
  id: string;
  orderId: string;
  comandaNumber: number;
  productName: string;
  quantity: number;
  options: string | null;
  notes: string | null;
  status: ItemStatus;
  createdAt: IsoDateTime;
  preparingAt: IsoDateTime | null;
  readyAt: IsoDateTime | null;
};

export type QueueTotal = {
  productName: string;
  quantity: number;
};

/** GET /floor/stations/{id}/queue. totals = só o que falta começar; warn/late = cores do tempo (TV-04). */
export type StationQueue = {
  stationId: string;
  stationName: string;
  stationKind: StationKind;
  warnMinutes: number;
  lateMinutes: number;
  totals: QueueTotal[];
  items: QueueItem[];
};

export type ReadyComanda = {
  comandaNumber: number;
  readyAt: IsoDateTime;
};

/** GET /floor/ready-board: painel do cliente, só números (TV-14). */
export type ReadyBoard = {
  displayMinutes: number;
  preparing: number[];
  ready: ReadyComanda[];
};

export type TabStatus = "open" | "closing_requested" | "closed" | "canceled" | "merged";

export type OrderItem = {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  saleType: "unit" | "weight";
  quantity: number;
  unitPriceCents: number;
  netWeightGrams: number | null;
  totalCents: number;
  stationId: string | null;
  status: ItemStatus;
  options: string | null;
  notes: string | null;
  createdAt: IsoDateTime;
  readyAt: IsoDateTime | null;
  deliveredAt: IsoDateTime | null;
  cancelReason: string | null;
  createdBy: string | null;
  createdByName: string | null;
  transferredFromTabId: string | null;
  transferredAt: IsoDateTime | null;
};

export type Tab = {
  id: string;
  comandaNumber: number;
  tableId: string | null;
  tableNumber: string | null;
  customerName: string | null;
  status: TabStatus;
  businessDate: string;
  openedBy: string | null;
  openedByName: string | null;
  openedAt: IsoDateTime;
  closingRequestedAt: IsoDateTime | null;
  closedAt: IsoDateTime | null;
  subtotalCents: number;
  discountCents: number;
  serviceFeeCents: number;
  serviceFeeEnabled: boolean;
  extraFeeCents: number;
  comandaLost: boolean;
  totalCents: number;
  paidCents: number;
  remainingCents: number;
  notes: string | null;
  items: OrderItem[];
};

/** GET /floor/weighings (PS-05): pesagem do dia operacional da casa, inclusive canceladas. */
export type Weighing = {
  itemId: string;
  tabId: string;
  comandaNumber: number;
  productName: string;
  netWeightGrams: number;
  totalCents: number;
  status: ItemStatus;
  createdAt: IsoDateTime;
  createdBy: string | null;
  createdByName: string | null;
  canceledAt: IsoDateTime | null;
};

/** GET /floor/tabs/history (CX-30 a CX-32). */
export type TabHistory = {
  id: string;
  comandaNumber: number;
  status: TabStatus;
  businessDate: string;
  customerName: string | null;
  tableNumber: string | null;
  openedByName: string | null;
  openedAt: IsoDateTime;
  closedAt: IsoDateTime | null;
  totalCents: number;
  paidCents: number;
  discountCents: number;
  comandaLost: boolean;
  canceledItems: number;
  paymentMethods: PaymentMethod[];
  payments: number;
};

/** Faixa das comandas ativas (AS-09, EQ-14). */
export type ComandaLayout = { start: number; end: number; total: number };

/** Motivo padronizado do cancelamento de item (MT-08). */
export type CancelReasonCode = "wrong_entry" | "gave_up" | "dropped" | "wrong_tab" | "wrong_weight" | "duplicate" | "other";
