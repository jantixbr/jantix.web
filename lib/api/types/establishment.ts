import { PaymentMethod } from "./cash";
import { IsoDateTime } from "./common";
import { DeviceKind } from "./session";

export type EstablishmentSettings = {
  businessDayCutoff: string;
  serviceFeePercent: number;
  lostComandaFeeCents: number;
  requireApprovalForCancel: boolean;
  readyDisplayMinutes: number;
  weightTareGrams: number;
  stationWarnMinutes: number;
  stationLateMinutes: number;
  serviceFeeDefaultOn: boolean;
  paymentMethods: PaymentMethod[];
  defaultWeightProductId: string | null;
  /** EQ-11. day: 0 = domingo … 6 = sábado. */
  openingHours: OpeningHoursDay[];
  onboarding: Onboarding;
  /** Metas: item entregue até N minutos depois de pronto conta como "Entrega no tempo" (MT-08). */
  deliveryOnTimeMinutes: number;
  /** EQ-17: avisar o garçom no celular quando o pedido dele fica pronto. */
  notifyWaiterOnReady: boolean;
};

export type OpeningHoursDay = { day: number; opens: string; closes: string };

/** Assistente de configuração (AS-08): 1 dados, 2 comandas, 3 cardápio, 4 estoque, 5 equipe. */
export type Onboarding = { step: number; completed: boolean; completedAt: IsoDateTime | null };

export type UpdateSettingsPayload = Partial<Omit<EstablishmentSettings, "onboarding">>;

export type Establishment = {
  id: string;
  tradeName: string;
  legalName: string | null;
  document: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
};

export type UpdateEstablishmentPayload = { tradeName?: string; document?: string | null; phone?: string | null };

export type Device = {
  id: string;
  name: string;
  kind: DeviceKind;
  stationId: string | null;
  paired: boolean;
  revoked: boolean;
  lastSeenAt: IsoDateTime | null;
  /** Só vem ao criar ou ao gerar um código novo. */
  pairingCode: string | null;
  pairingExpiresAt: IsoDateTime | null;
};

export type CreateDevicePayload = {
  name: string;
  kind: DeviceKind;
  stationId: string | null;
};

/** POST /establishments (AS-06). document e phone só com números (+55…). */
export type CreateEstablishmentPayload = {
  tradeName: string;
  segment?: string | null;
  document?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  timezone?: string | null;
  comandaCount?: number | null;
  loadMenuTemplate?: boolean | null;
};
