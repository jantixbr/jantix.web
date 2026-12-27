import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { ListResponse } from "@/lib/api/types/common";
import { CancelReasonCode, ComandaLayout, ItemStatus, ReadyBoard, Station, StationQueue, Tab, TabHistory, Weighing } from "@/lib/api/types/floor";

/** Salão: telas grandes (fila da estação e painel do cliente), caixa e pesagem. */
export class FloorService extends Service {
  static stations() {
    return this.request(() => this.client.get<ApiResult<ListResponse<Station>>>("/floor/stations"));
  }

  /** includeReady: a cozinha mostra a coluna Pronto (TV-10). */
  static queue(stationId: string, includeReady: boolean) {
    return this.request(() =>
      this.client.get<ApiResult<StationQueue>>(`/floor/stations/${stationId}/queue`, { params: { includeReady } }),
    );
  }

  /** Move o pedido inteiro, só os itens desta estação (TV-05, TV-11). */
  static setOrderStatus(orderId: string, status: ItemStatus, stationId: string) {
    return this.request(() => this.client.post<ApiResult<unknown>>(`/floor/orders/${orderId}/status`, { status, stationId }));
  }

  static comandaLayout() {
    return this.request(() => this.client.get<ApiResult<ComandaLayout>>("/floor/comandas/layout"));
  }

  /** AS-10, EQ-14: as que faltam nascem; as que sobram ficam inativas (com histórico). */
  static setComandaLayout(start: number, total: number) {
    return this.request(() => this.client.put<ApiResult<ComandaLayout>>("/floor/comandas/layout", { start, total }));
  }

  static readyBoard() {
    return this.request(() => this.client.get<ApiResult<ReadyBoard>>("/floor/ready-board"));
  }

  /** Contas abertas (open e closing_requested). */
  static openTabs() {
    return this.request(() => this.client.get<ApiResult<ListResponse<Tab>>>("/floor/tabs"));
  }

  static tab(id: string) {
    return this.request(() => this.client.get<ApiResult<Tab>>(`/floor/tabs/${id}`));
  }

  /** CX-30 a CX-32: status closed | open | all; q = número ou nome. Datas = dias operacionais (aaaa-mm-dd). */
  static history(from: string, to: string, status: "closed" | "open", q: string) {
    return this.request(() =>
      this.client.get<ApiResult<ListResponse<TabHistory>>>("/floor/tabs/history", { params: { from, to, status, q: q || undefined } }),
    );
  }

  /** CX-04: taxa de serviço desta conta. */
  static setServiceFee(tabId: string, enabled: boolean) {
    return this.request(() => this.client.post<ApiResult<Tab>>(`/floor/tabs/${tabId}/service-fee`, { enabled }));
  }

  /** CX-17: desconto com motivo; sem a permissão, o PIN de quem autoriza. */
  static discount(tabId: string, amountCents: number, reason: string, approverPin: string | null) {
    return this.request(() => this.client.post<ApiResult<Tab>>(`/floor/tabs/${tabId}/discount`, { amountCents, reason, approverPin }));
  }

  /** CX-18: comanda perdida (taxa das configurações; a comanda fica bloqueada ao fechar). */
  static lostComanda(tabId: string) {
    return this.request(() => this.client.post<ApiResult<Tab>>(`/floor/tabs/${tabId}/lost-comanda`));
  }

  /** Conta aberta da comanda pelo número. Livre: erro NoOpenTab; número que não existe: ComandaNotFound. */
  static tabByComanda(number: number) {
    return this.request(() => this.client.get<ApiResult<Tab>>(`/floor/comandas/${number}/tab`));
  }

  /**
   * PS-01: pesagem pelo número da comanda (abre a conta se a comanda estiver livre).
   * O peso é o que a balança mostra, já sem o prato: vai com tara zero.
   */
  static weighOnComanda(number: number, productId: string, weightGrams: number) {
    return this.request(() =>
      this.client.post<ApiResult<Tab>>(`/floor/comandas/${number}/weighings`, { productId, grossWeightGrams: weightGrams, tareGrams: 0, tableId: null }),
    );
  }

  /** PS-05: últimas pesagens do dia operacional da casa (de todos os aparelhos), mais novas primeiro, inclusive canceladas. */
  static weighings(limit = 15) {
    return this.request(() => this.client.get<ApiResult<ListResponse<Weighing>>>("/floor/weighings", { params: { limit } }));
  }

  /** Cancela um item com motivo (vai para a auditoria). Sem a permissão de cancelar, o PIN de quem tem. */
  static cancelItem(itemId: string, reason: string, approverPin: string | null, reasonCode: CancelReasonCode = "other") {
    return this.request(() => this.client.post<ApiResult<Tab>>(`/floor/items/${itemId}/cancel`, { reason, approverPin, reasonCode }));
  }

  /** CX-34: só o Admin reabre, com motivo. */
  static reopen(tabId: string, reason: string) {
    return this.request(() => this.client.post<ApiResult<Tab>>(`/floor/tabs/${tabId}/reopen`, { reason }));
  }
}
