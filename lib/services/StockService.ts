import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { ListResponse } from "@/lib/api/types/common";
import { MovementType, ProductionLine, ProductionSuggestion, SaveStockItemPayload, StockItem, StockMovement, StockSummary } from "@/lib/api/types/stock";

/** Estoque (06-cardapio-estoque-compras.md). */
export class StockService extends Service {
  static items(includeInactive = false) {
    return this.request(() => this.client.get<ApiResult<ListResponse<StockItem>>>("/stock/items", { params: { includeInactive } }));
  }

  static createItem(payload: SaveStockItemPayload) {
    return this.request(() => this.client.post<ApiResult<StockItem>>("/stock/items", payload));
  }

  static updateItem(id: string, payload: SaveStockItemPayload) {
    return this.request(() => this.client.patch<ApiResult<StockItem>>(`/stock/items/${id}`, payload));
  }

  /** ES-10. */
  static summary() {
    return this.request(() => this.client.get<ApiResult<StockSummary>>("/stock/summary"));
  }

  /** ES-14: todas as movimentações (ou as de um item). */
  static movements(limit = 30, itemId?: string) {
    return this.request(() =>
      itemId
        ? this.client.get<ApiResult<ListResponse<StockMovement>>>(`/stock/items/${itemId}/movements`, { params: { limit } })
        : this.client.get<ApiResult<ListResponse<StockMovement>>>("/stock/movements", { params: { limit } }),
    );
  }

  /** ES-15: perda, consumo ou ajuste (com sinal), com motivo. */
  static move(stockItemId: string, type: Extract<MovementType, "loss" | "consumption" | "adjustment">, quantity: number, reason: string) {
    return this.request(() => this.client.post<ApiResult<StockItem>>("/stock/movements", { stockItemId, type, quantity, reason }));
  }

  /** Contagem: o sistema ajusta a diferença (ES-15 e estoque inicial do assistente). */
  static count(items: { stockItemId: string; countedQuantity: number }[], notes?: string) {
    return this.request(() => this.client.post<ApiResult<{ id: string; adjusted: number }>>("/stock/counts", { items, notes }));
  }

  /** ES-29. */
  static productionSuggestion(itemId: string) {
    return this.request(() => this.client.get<ApiResult<ProductionSuggestion>>("/stock/productions/suggestion", { params: { itemId } }));
  }

  /** ES-28 a ES-31. */
  static produce(consumed: ProductionLine[], produced: ProductionLine[], notes?: string) {
    return this.request(() => this.client.post<ApiResult<{ id: string; costCents: number }>>("/stock/productions", { consumed, produced, notes }));
  }
}
