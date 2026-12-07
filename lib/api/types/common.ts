/** Lista simples devolvida pela API: `{ items: [...] }`. */
export type ListResponse<T> = {
  items: T[];
};

/** Datas trafegam como texto ISO 8601 em UTC; a tela formata no fuso do aparelho. */
export type IsoDateTime = string;

/** Data sem hora, "aaaa-mm-dd" (dia operacional). */
export type IsoDate = string;
