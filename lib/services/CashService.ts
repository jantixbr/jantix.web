import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { CashSession, PaymentInput, PaymentResult, TabPayment } from "@/lib/api/types/cash";
import { ListResponse } from "@/lib/api/types/common";

/** Caixa: turno, recebimento, sangria e suprimento (CX-01 a CX-27). */
export class CashService extends Service {
  /** Turno aberto. Sem turno, a API responde CashClosed (422). */
  static current() {
    return this.request(() => this.client.get<ApiResult<CashSession>>("/cash/sessions/current"));
  }

  static open(openingAmountCents: number) {
    return this.request(() => this.client.post<ApiResult<CashSession>>("/cash/sessions", { openingAmountCents, registerId: null, notes: null }));
  }

  /** CX-23: contado de cada forma; o dinheiro vai também em countedCashCents. */
  static close(sessionId: string, counts: { method: string; countedCents: number }[], notes: string | null) {
    const cash = counts.find((c) => c.method === "cash")?.countedCents ?? 0;
    return this.request(() =>
      this.client.post<ApiResult<CashSession>>(`/cash/sessions/${sessionId}/close`, { countedCashCents: cash, notes, counts }),
    );
  }

  /** CX-22: withdrawal = sangria; deposit = suprimento. */
  static movement(sessionId: string, type: "withdrawal" | "deposit", amountCents: number, reason: string) {
    return this.request(() => this.client.post<ApiResult<CashSession>>(`/cash/sessions/${sessionId}/movements`, { type, amountCents, reason }));
  }

  static pay(tabIds: string[], payments: PaymentInput[]) {
    return this.request(() => this.client.post<ApiResult<PaymentResult>>("/cash/payments", { tabIds, payments }));
  }

  static paymentsOfTab(tabId: string) {
    return this.request(() => this.client.get<ApiResult<ListResponse<TabPayment>>>("/cash/payments", { params: { tabId } }));
  }
}
