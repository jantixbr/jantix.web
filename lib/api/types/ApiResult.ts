/** Sucesso: o backend devolve o próprio Result<T> serializado. */
export type ApiResult<T> = {
  value: T;
  isSuccess: boolean;
};

/** Item de `errors` no ProblemDetails do backend (ApplicationError). */
export type ApiError = {
  code: string;
  details: string;
  /** EApplicationErrorCategory, serializado como número. */
  category: number;
  /** Nome da propriedade em PascalCase (ex.: "Email"), quando o erro é de validação. */
  property?: string | null;
};

/** Erro: ApiProblemDetails do backend. */
export type ApiProblemDetails = {
  title?: string;
  status?: number;
  instance?: string;
  detail?: string;
  traceId?: string;
  errors?: ApiError[];
  additionalData?: Record<string, unknown>;
};
