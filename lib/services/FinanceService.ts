import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { ListResponse } from "@/lib/api/types/common";
import { Cashflow, FinancialCategory, FinancialEntry, SaveEntryPayload, SaveRecurringPayload } from "@/lib/api/types/finance";

/** Financeiro (07-financeiro-relatorios.md). */
export class FinanceService extends Service {
  static categories() {
    return this.request(() => this.client.get<ApiResult<ListResponse<FinancialCategory>>>("/finance/categories"));
  }

  /** FN-05, FN-06: entradas e saídas juntas, com o que sobrou. Datas = dias operacionais. */
  static cashflow(from: string, to: string, limit = 100) {
    return this.request(() => this.client.get<ApiResult<Cashflow>>("/finance/cashflow", { params: { from, to, limit } }));
  }

  static entries(from: string, to: string, type?: "income" | "expense") {
    return this.request(() =>
      this.client.get<ApiResult<{ items: FinancialEntry[]; incomeCents: number; expenseCents: number }>>("/finance/entries", { params: { from, to, type } }),
    );
  }

  static createEntry(payload: SaveEntryPayload) {
    return this.request(() => this.client.post<ApiResult<FinancialEntry>>("/finance/entries", payload));
  }

  /** FN-14: despesa fixa, lançada todo mês no dia escolhido (1 a 28). */
  static createRecurring(payload: SaveRecurringPayload) {
    return this.request(() => this.client.post<ApiResult<unknown>>("/finance/recurring", payload));
  }
}
