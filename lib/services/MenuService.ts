import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { CreateProductPayload, Menu, MenuCategory, MenuProduct, OptionInput, RecipeLine, UpdateProductPayload } from "@/lib/api/types/menu";

/** Cardápio e receitas (06-cardapio-estoque-compras.md, ES-01 a ES-09). */
export class MenuService extends Service {
  /** includeInactive: a gestão vê também o que está fora de venda. */
  static get(includeInactive = false) {
    return this.request(() => this.client.get<ApiResult<Menu>>("/menu", { params: includeInactive ? { includeInactive: true } : undefined }));
  }

  /** Preço de venda (assistente, passo do cardápio). */
  static setPrice(productId: string, priceCents: number) {
    return this.request(() => this.client.patch<ApiResult<MenuProduct>>(`/menu/products/${productId}`, { priceCents }));
  }

  /** EQ-13: o preço do quilo mora no produto "Prato no quilo". */
  static setPricePerKg(productId: string, pricePerKgCents: number) {
    return this.request(() => this.client.patch<ApiResult<MenuProduct>>(`/menu/products/${productId}`, { pricePerKgCents }));
  }

  static createProduct(payload: CreateProductPayload) {
    return this.request(() => this.client.post<ApiResult<MenuProduct>>("/menu/products", payload));
  }

  /** ES-07: preço novo vale para os próximos pedidos e fica na auditoria. */
  static updateProduct(id: string, payload: UpdateProductPayload) {
    return this.request(() => this.client.patch<ApiResult<MenuProduct>>(`/menu/products/${id}`, payload));
  }

  static setOptions(id: string, options: OptionInput[]) {
    return this.request(() => this.client.put<ApiResult<MenuProduct>>(`/menu/products/${id}/options`, { options }));
  }

  static setRecipe(id: string, items: RecipeLine[]) {
    return this.request(() => this.client.put<ApiResult<MenuProduct>>(`/menu/products/${id}/recipe`, { items }));
  }

  static createCategory(name: string) {
    return this.request(() => this.client.post<ApiResult<MenuCategory>>("/menu/categories", { name }));
  }

  static updateCategory(id: string, payload: { name?: string; active?: boolean; sortOrder?: number }) {
    return this.request(() => this.client.patch<ApiResult<MenuCategory>>(`/menu/categories/${id}`, payload));
  }
}
