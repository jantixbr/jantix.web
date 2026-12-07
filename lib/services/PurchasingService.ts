import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { ListResponse } from "@/lib/api/types/common";
import { CreatePurchasePayload, Purchase, ShoppingList, StockUnit, Supplier, WhereToBuy } from "@/lib/api/types/stock";

/** Compras: fornecedores, lista de compras e entrada de mercadoria. */
export class PurchasingService extends Service {
  static suppliers() {
    return this.request(() => this.client.get<ApiResult<ListResponse<Supplier>>>("/purchasing/suppliers"));
  }

  static createSupplier(name: string, kind: WhereToBuy = "other") {
    return this.request(() => this.client.post<ApiResult<Supplier>>("/purchasing/suppliers", { name, kind }));
  }

  /** ES-20: a lista se atualiza sozinha pelo estoque ao abrir. */
  static list() {
    return this.request(() => this.client.get<ApiResult<ShoppingList>>("/purchasing/list"));
  }

  /** ES-27: do estoque (stockItemId) ou avulso (name e unit). */
  static addItem(payload: { stockItemId?: string; name?: string; unit?: StockUnit; qtyToBuy: number }) {
    return this.request(() => this.client.post<ApiResult<ShoppingList>>("/purchasing/list/items", payload));
  }

  static removeItem(id: string) {
    return this.request(() => this.client.delete<ApiResult<ShoppingList>>(`/purchasing/list/items/${id}`));
  }

  /** ES-17 a ES-19b: entrada de mercadoria; os itens comprados saem da lista aberta. */
  static createPurchase(payload: CreatePurchasePayload) {
    return this.request(() => this.client.post<ApiResult<Purchase>>("/purchasing/purchases", payload));
  }
}
