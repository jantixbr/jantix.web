import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { ListResponse } from "@/lib/api/types/common";
import { CreateDevicePayload, CreateEstablishmentPayload, Device, Establishment, EstablishmentSettings, Onboarding, UpdateEstablishmentPayload, UpdateSettingsPayload } from "@/lib/api/types/establishment";

/** Configurações da casa e aparelhos pareados (EQ-18, EQ-19). */
export class EstablishmentService extends Service {
  /** AS-06: cria o restaurante da conta logada, com teste grátis e as comandas. Depois, entre nele (POST /api/auth/establishment). */
  static create(payload: CreateEstablishmentPayload) {
    return this.request(() => this.client.post<ApiResult<Establishment>>("/establishments", payload));
  }

  static current() {
    return this.request(() => this.client.get<ApiResult<Establishment>>("/establishment"));
  }

  /** EQ-11: nome e CNPJ ou CPF. */
  static update(payload: UpdateEstablishmentPayload) {
    return this.request(() => this.client.patch<ApiResult<Establishment>>("/establishment", payload));
  }

  /** AS-08, AS-11: guarda o passo do assistente, ou conclui. */
  static onboarding(payload: { step?: number; completed?: boolean }) {
    return this.request(() => this.client.patch<ApiResult<Onboarding>>("/establishment/onboarding", payload));
  }

  static settings() {
    return this.request(() => this.client.get<ApiResult<EstablishmentSettings>>("/establishment/settings"));
  }

  static updateSettings(payload: UpdateSettingsPayload) {
    return this.request(() => this.client.patch<ApiResult<EstablishmentSettings>>("/establishment/settings", payload));
  }

  static devices() {
    return this.request(() => this.client.get<ApiResult<ListResponse<Device>>>("/establishment/devices"));
  }

  /** Cria o aparelho e já devolve o código de pareamento (6 dígitos, vale 10 min). */
  static createDevice(payload: CreateDevicePayload) {
    return this.request(() => this.client.post<ApiResult<Device>>("/establishment/devices", payload));
  }

  static newPairingCode(deviceId: string) {
    return this.request(() => this.client.post<ApiResult<Device>>(`/establishment/devices/${deviceId}/pairing-code`));
  }

  /** "Desligar aparelho": revoga a sessão do aparelho. */
  static revokeDevice(deviceId: string) {
    return this.request(() => this.client.delete<ApiResult<unknown>>(`/establishment/devices/${deviceId}`));
  }
}
