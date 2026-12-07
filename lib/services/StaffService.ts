import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { ListResponse } from "@/lib/api/types/common";
import { RolePermissions, SaveStaffPayload, StaffMember } from "@/lib/api/types/staff";

/** Equipe (08-equipe-configuracoes.md). */
export class StaffService extends Service {
  static list() {
    return this.request(() => this.client.get<ApiResult<ListResponse<StaffMember>>>("/staff"));
  }

  static create(payload: SaveStaffPayload & { name: string; roles: string[] }) {
    return this.request(() => this.client.post<ApiResult<StaffMember>>("/staff", payload));
  }

  static update(id: string, payload: SaveStaffPayload) {
    return this.request(() => this.client.patch<ApiResult<StaffMember>>(`/staff/${id}`, payload));
  }

  static setPin(id: string, pin: string | null) {
    return this.request(() => this.client.put<ApiResult<StaffMember>>(`/staff/${id}/pin`, { pin }));
  }

  /** EQ-07: PIN de 4 números livre na casa. */
  static suggestPin() {
    return this.request(() => this.client.post<ApiResult<{ pin: string }>>("/staff/pin/suggest"));
  }

  /** EQ-02. */
  static roles() {
    return this.request(() => this.client.get<ApiResult<ListResponse<RolePermissions>>>("/staff/roles"));
  }

  /** RG-04: o dono ajusta o que a função pode (null volta ao padrão). */
  static setRolePermissions(role: string, permissions: string[] | null) {
    return this.request(() => this.client.put<ApiResult<RolePermissions>>(`/staff/roles/${role}/permissions`, { permissions }));
  }
}
