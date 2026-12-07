export type SaleType = "unit" | "weight";

/** Opção do item (ES-09): grupo ("Ponto da carne"), nome ("Ao ponto") e acréscimo. */
export type MenuOption = { id: string; group: string; name: string; priceDeltaCents: number };

/** Receita (ES-05, RG-13): quanto do insumo sai por unidade vendida (por kg nos itens por peso). */
export type RecipeLine = { stockItemId: string; quantity: number };

export type MenuProduct = {
  id: string;
  categoryId: string;
  name: string;
  code: string | null;
  saleType: SaleType;
  priceCents: number | null;
  pricePerKgCents: number | null;
  /** Para onde o pedido vai (RG-12). Nulo = direto, sem preparo. */
  stationId: string | null;
  active: boolean;
  sortOrder: number;
  options: MenuOption[];
  recipe: RecipeLine[];
  /** Algum insumo da receita não dá para uma unidade (só aviso). */
  lowStock: boolean;
};

export type MenuCategory = { id: string; name: string; sortOrder: number; active: boolean; products: MenuProduct[] };

export type OptionInput = { group: string; name: string; priceDeltaCents: number };

export type CreateProductPayload = {
  categoryId: string;
  name: string;
  code?: string | null;
  saleType: SaleType;
  priceCents?: number | null;
  pricePerKgCents?: number | null;
  stationId?: string | null;
  options?: OptionInput[];
  recipe?: RecipeLine[];
};

/** Campos ausentes não mudam. clearStation = true deixa o item "direto". */
export type UpdateProductPayload = {
  categoryId?: string;
  name?: string;
  code?: string | null;
  priceCents?: number;
  pricePerKgCents?: number;
  stationId?: string;
  clearStation?: boolean;
  active?: boolean;
};
export type Menu = { categories: MenuCategory[] };

export type StaffDirectoryEntry = { id: string; name: string; initials: string; roles: string[]; hasPin: boolean };
