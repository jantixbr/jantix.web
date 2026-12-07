import { IsoDateTime } from "./common";

export type StockUnit = "kg" | "l" | "un";
export type StockGroup = "meat" | "skewer" | "drink" | "produce" | "grocery" | "disposable" | "cleaning" | "fuel" | "other";
export type WhereToBuy = "wholesale" | "butcher" | "market" | "drinks_distributor" | "other";

export const GROUP_LABELS: Record<StockGroup, string> = {
  meat: "Carnes",
  skewer: "Espetinhos",
  drink: "Bebidas",
  produce: "Hortifrúti",
  grocery: "Mercearia",
  disposable: "Descartáveis",
  cleaning: "Limpeza",
  fuel: "Carvão e gás",
  other: "Outros",
};

export const UNIT_LABELS: Record<StockUnit, string> = { kg: "kg", l: "L", un: "un" };

export const WHERE_LABELS: Record<WhereToBuy, string> = {
  wholesale: "Atacado",
  butcher: "Açougue",
  market: "Mercado",
  drinks_distributor: "Distribuidora de bebidas",
  other: "Outros",
};

export type StockItem = {
  id: string;
  name: string;
  group: StockGroup;
  unit: StockUnit;
  currentQuantity: number;
  minQuantity: number;
  parQuantity: number;
  avgCostCents: number;
  low: boolean;
  purchaseUnit: string | null;
  purchaseUnitFactor: number | null;
  whereToBuy: WhereToBuy | null;
  active: boolean;
  /** Feito na casa (ES-33): insumo de origem e quanto dele vai em uma unidade. */
  sourceItemId: string | null;
  sourceQuantity: number | null;
  updatedAt: IsoDateTime;
};

export type SaveStockItemPayload = {
  name?: string;
  group?: StockGroup;
  unit?: StockUnit;
  minQuantity?: number;
  parQuantity?: number;
  whereToBuy?: WhereToBuy | null;
  initialQuantity?: number;
  sourceItemId?: string | null;
  /** 0 desliga a origem. */
  sourceQuantity?: number | null;
  active?: boolean;
};

export type MovementType = "sale" | "sale_reversal" | "purchase" | "production_in" | "production_out" | "consumption" | "loss" | "adjustment";

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  sale: "Venda",
  sale_reversal: "Cancelamento",
  purchase: "Compra",
  production_in: "Produção",
  production_out: "Usado na produção",
  consumption: "Consumo da cozinha",
  loss: "Perda",
  adjustment: "Ajuste",
};

export type StockMovement = {
  id: string;
  stockItemId: string;
  type: MovementType;
  quantity: number;
  unitCostCents: number | null;
  reason: string | null;
  businessDate: string;
  createdAt: IsoDateTime;
  itemName: string | null;
  unit: StockUnit | null;
  staffName: string | null;
};

export type StockSummary = {
  businessDate: string;
  items: number;
  low: number;
  outToday: number;
  lossTodayCents: number;
  stockValueCents: number;
};

export type ProductionLine = { stockItemId: string; quantity: number };

export type ProductionSuggestion = {
  stockItemId: string;
  source: "last" | "source" | "none";
  producedQuantity: number;
  producedAt: IsoDateTime | null;
  consumed: { stockItemId: string; name: string; unit: StockUnit; quantity: number; perUnit: number }[];
};

// ------------------------------------------------------------------ compras
export type Supplier = { id: string; name: string; document: string | null; phone: string | null; kind: WhereToBuy; active: boolean };

export type PurchasePaymentMethod = "cash" | "pix" | "debit" | "credit" | "boleto" | "other";

export const PURCHASE_PAYMENT_LABELS: Record<PurchasePaymentMethod, string> = {
  pix: "Pix",
  cash: "Dinheiro",
  debit: "Débito",
  credit: "Crédito",
  boleto: "Boleto",
  other: "Outra",
};

export type ShoppingListItem = {
  id: string;
  stockItemId: string | null;
  itemName: string;
  unit: StockUnit;
  whereToBuy: WhereToBuy | null;
  currentQuantity: number;
  suggestedQty: number;
  qtyToBuy: number;
  boughtQty: number | null;
  unitPriceCents: number | null;
  checked: boolean;
  minQuantity: number | null;
  manual: boolean;
  note: string | null;
};

export type ShoppingList = {
  id: string;
  status: "open" | "done" | "canceled";
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  lowCount: number;
  estimatedCents: number;
  items: ShoppingListItem[];
};

export type PurchaseItemInput = { stockItemId: string; quantity: number; unitCostCents: number };

export type CreatePurchasePayload = {
  supplierId: string | null;
  items: PurchaseItemInput[];
  paymentMethod: PurchasePaymentMethod | null;
  paid: boolean;
  notes?: string | null;
  createExpense: boolean;
  purchasedOn: string;
};

export type Purchase = {
  id: string;
  supplierName: string | null;
  purchasedAt: IsoDateTime;
  businessDate: string;
  totalCents: number;
  paymentMethod: PurchasePaymentMethod | null;
  financialEntryId: string | null;
  items: { stockItemId: string | null; itemName: string | null; quantity: number; unitCostCents: number; totalCents: number }[];
};
