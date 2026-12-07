import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { AuditAction, AuditEntry } from "@/lib/api/types/audit";
import { ListResponse } from "@/lib/api/types/common";

/** Auditoria (EQ-21, RG-21). from/to em ISO; o fim é exclusivo. */
export class AuditService extends Service {
  static list(params: { from?: string; to?: string; action?: AuditAction | null; limit?: number }) {
    return this.request(() =>
      this.client.get<ApiResult<ListResponse<AuditEntry>>>("/audit", {
        params: { from: params.from, to: params.to, action: params.action || undefined, limit: params.limit ?? 300 },
      }),
    );
  }
}
