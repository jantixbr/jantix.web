import { ApiError } from "./types/ApiResult";
import { ErrorCode } from "./types/ErrorCode";

const DEFAULT_MESSAGE = "Ocorreu um erro inesperado. Tente novamente.";

interface IApiExceptionParams {
  status: number | null;
  title: string;
  traceId?: string;
  errors: ApiError[];
}

/** Erro de API já normalizado. Nenhuma tela precisa conhecer o formato do axios. */
export class ApiException extends Error {
  readonly status: number | null;
  readonly title: string;
  readonly traceId?: string;
  readonly errors: ApiError[];

  constructor({ status, title, traceId, errors }: IApiExceptionParams) {
    super(errors[0]?.details ?? title ?? DEFAULT_MESSAGE);
    Object.setPrototypeOf(this, ApiException.prototype);

    this.name = "ApiException";
    this.status = status;
    this.title = title;
    this.traceId = traceId;
    this.errors = errors;
  }

  /** Código do primeiro erro. */
  get code(): string {
    return this.errors[0]?.code ?? ErrorCode.UNEXPECTED;
  }

  get isNetworkError(): boolean {
    return this.code === ErrorCode.NETWORK_ERROR;
  }

  hasCode(code: string): boolean {
    return this.errors.some(error => error.code === code);
  }

  /** Mensagem do primeiro erro (o backend já devolve em pt-BR). */
  firstMessage(fallback = DEFAULT_MESSAGE): string {
    return this.errors[0]?.details || fallback;
  }

  /**
   * Erros de validação por campo do formulário.
   * Converte o nome da propriedade do backend (PascalCase) para camelCase: "Email" → "email".
   */
  fieldErrors(): Record<string, string> {
    return this.errors.reduce<Record<string, string>>((fields, error) => {
      if (!error.property) {
        return fields;
      }

      const field = error.property.charAt(0).toLowerCase() + error.property.slice(1);

      if (!fields[field]) {
        fields[field] = error.details;
      }

      return fields;
    }, {});
  }
}
