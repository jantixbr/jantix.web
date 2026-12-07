import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { Invoice, Subscription, SubscriptionPaymentMethod } from "@/lib/api/types/billing";
import { ListResponse } from "@/lib/api/types/common";

/** Assinatura da casa (01-assinatura-e-acesso.md, AS-18 a AS-26). A situação só muda pelo gateway ou pela rotina (AS-29). */
export class BillingService extends Service {
  static subscription() {
    return this.request(() => this.client.get<ApiResult<Subscription>>("/establishment/subscription"));
  }

  static invoices() {
    return this.request(() => this.client.get<ApiResult<ListResponse<Invoice>>>("/establishment/invoices"));
  }

  /** AS-20. Cartão: o token do componente do gateway, nunca o número. Com fatura aberta, o cartão novo já é cobrado. */
  static setPaymentMethod(method: SubscriptionPaymentMethod, cardToken?: string) {
    return this.request(() => this.client.put<ApiResult<Subscription>>("/establishment/subscription/payment-method", { method, cardToken }));
  }

  /** AS-22: vale no fim do mês já pago e pode ser desfeito até lá. */
  static cancel() {
    return this.request(() => this.client.post<ApiResult<Subscription>>("/establishment/subscription/cancel"));
  }

  static resume() {
    return this.request(() => this.client.post<ApiResult<Subscription>>("/establishment/subscription/resume"));
  }
}

export const billingKeys = {
  subscription: ["billing", "subscription"] as const,
  invoices: ["billing", "invoices"] as const,
};
