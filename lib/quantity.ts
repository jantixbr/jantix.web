import { StockUnit } from "@/lib/api/types/stock";

const number = (digits: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits });

/**
 * Quantidade com unidade (ES-16): menos de 1 kg ou 1 L aparece em gramas ou ml (0,150 kg = 150 g);
 * unidades sem casas decimais.
 */
export function formatQty(quantity: number, unit: StockUnit | null | undefined) {
  if (unit === "kg" && Math.abs(quantity) < 1 && quantity !== 0) return `${number(0).format(quantity * 1000)} g`;
  if (unit === "l" && Math.abs(quantity) < 1 && quantity !== 0) return `${number(0).format(quantity * 1000)} ml`;
  if (unit === "un") return `${number(0).format(quantity)} un`;
  return `${number(3).format(quantity)} ${unit === "l" ? "L" : unit ?? ""}`.trim();
}

/** "1,5" → 1.5; vazio → null. */
export function parseQty(text: string): number | null {
  const raw = text.replace(/\s/g, "");
  const clean = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  if (!clean) return null;
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

/** 1.5 → "1,5". */
export function qtyInput(quantity: number) {
  return String(Math.round(quantity * 1000) / 1000).replace(".", ",");
}
