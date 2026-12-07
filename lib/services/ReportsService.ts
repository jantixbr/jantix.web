import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { PeriodReport } from "@/lib/api/types/reports";

/** Relatórios (07-financeiro-relatorios.md). Período de até 1 ano, em dias operacionais. */
export class ReportsService extends Service {
  static period(from: string, to: string) {
    return this.request(() => this.client.get<ApiResult<PeriodReport>>("/reports/period", { params: { from, to } }));
  }
}
