import { Service } from "@/lib/api/client";
import { AdminAction, AdminEstablishment, AdminEstablishmentDetail, AdminInvoice, AdminOverview } from "@/lib/api/types/admin";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { ListResponse } from "@/lib/api/types/common";

/** Área da equipe da Jantix (AD-01 a AD-07). A API confere o superadmin a cada chamada. */
export class AdminService extends Service {
  /** 200 para superadmin; 403 para qualquer outra sessão. */
  static check() {
    return this.request(() => this.client.get<ApiResult<boolean>>("/admin/me"));
  }

  static overview() {
    return this.request(() => this.client.get<ApiResult<AdminOverview>>("/admin/overview"));
  }

  static establishments(q?: string, status?: string) {
    return this.request(() => this.client.get<ApiResult<ListResponse<AdminEstablishment>>>("/admin/establishments", { params: { q: q || undefined, status: status || undefined } }));
  }

  /** AD-04, AD-06: o motivo é obrigatório e fica registrado. */
  static establishment(id: string, reason: string) {
    return this.request(() => this.client.get<ApiResult<AdminEstablishmentDetail>>(`/admin/establishments/${id}`, { params: { reason } }));
  }

  static extendTrial(id: string, days: number, reason: string) {
    return this.request(() => this.client.post<ApiResult<AdminEstablishmentDetail>>(`/admin/establishments/${id}/extend-trial`, { days, reason }));
  }

  static reactivate(id: string, days: number, reason: string) {
    return this.request(() => this.client.post<ApiResult<AdminEstablishmentDetail>>(`/admin/establishments/${id}/reactivate`, { days, reason }));
  }

  static invoices(status?: string) {
    return this.request(() => this.client.get<ApiResult<ListResponse<AdminInvoice>>>("/admin/invoices", { params: { status: status || undefined } }));
  }

  static actions() {
    return this.request(() => this.client.get<ApiResult<ListResponse<AdminAction>>>("/admin/actions"));
  }
}

export const adminKeys = {
  check: ["admin", "check"] as const,
  overview: ["admin", "overview"] as const,
  establishments: (q: string, status: string) => ["admin", "establishments", q, status] as const,
  invoices: (status: string) => ["admin", "invoices", status] as const,
  actions: ["admin", "actions"] as const,
};
