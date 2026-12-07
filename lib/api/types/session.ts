/** Tipo da sessão: conta (dono), aparelho pareado ou funcionário que entrou com PIN num aparelho. */
export type SessionKind = "user" | "device" | "staff";

/** Tipo do aparelho pareado (EQ-19). */
export type DeviceKind = "station" | "ready_display" | "shared";

/** O que o app lê do access token (a assinatura é conferida pelo backend, não aqui). */
export type SessionInfo = {
  kind: SessionKind;
  id: string;
  name: string;
  firstName: string;
  initials: string;
  email: string | null;
  establishmentId: string | null;
  staffMemberId: string | null;
  deviceId: string | null;
  deviceKind: DeviceKind | null;
  stationId: string | null;
  roles: string[];
  permissions: string[];
  expiresAt: number;
};

/** Resposta do BFF: o refresh token fica no cookie, o navegador só recebe o access token. */
export type SessionTokens = {
  accessToken: string;
  expiresIn: number;
  sessionKind: SessionKind;
  establishmentId: string | null;
};

/** Permissões (iguais a Core/Staff/Models/StaffModels.cs). */
export const Permissions = {
  TabsOpen: "floor.tabs.open",
  OrdersCreate: "floor.orders.create",
  ItemsCancel: "floor.items.cancel",
  Discount: "floor.discount",
  TabsReopen: "floor.tabs.reopen",
  Weighing: "floor.weighing",
  StationView: "station.view",
  StationUpdate: "station.update",
  ReadyView: "ready.view",
  CashOperate: "cash.operate",
  SettingsManage: "settings.manage",
  FloorManage: "floor.manage",
  MenuManage: "menu.manage",
  StaffManage: "staff.manage",
  ReportsView: "reports.view",
  FinanceManage: "finance.manage",
  StockView: "stock.view",
  StockMove: "stock.move",
  StockManage: "stock.manage",
  PurchasingList: "purchasing.list",
  PurchasingManage: "purchasing.manage",
  BillingManage: "billing.manage",
  AuditView: "audit.view",
} as const;
