import { isAxiosError } from "axios";

import { ApiProblemDetails } from "./types/ApiResult";
import { ErrorCode } from "./types/ErrorCode";

import { ApiException } from "./ApiException";

function syntheticError(status: number | null, code: ErrorCode, details: string, title?: string, traceId?: string) {
  return new ApiException({
    status,
    title: title || code,
    traceId,
    errors: [{ code, details, category: 0, property: null }],
  });
}

/**
 * Converte qualquer falha de requisição em ApiException:
 * - ProblemDetails com `errors` → usa como está;
 * - ProblemDetails sem `errors` (500, timeout, 401 de token) → erro sintético pelo status;
 * - sem resposta → NetworkError.
 */
export function parseApiError(error: unknown): ApiException {
  if (error instanceof ApiException) {
    return error;
  }

  if (isAxiosError(error)) {
    if (!error.response) {
      return syntheticError(
        null,
        ErrorCode.NETWORK_ERROR,
        "Não foi possível conectar ao servidor. Verifique a sua conexão e tente novamente.",
      );
    }

    const { status } = error.response;
    const data = error.response.data as ApiProblemDetails | undefined;

    if (data && Array.isArray(data.errors) && data.errors.length > 0) {
      return new ApiException({
        status,
        title: data.title ?? "",
        traceId: data.traceId,
        errors: data.errors,
      });
    }

    if (status === 401) {
      return syntheticError(status, ErrorCode.UNAUTHORIZED, "Sua sessão expirou. Entre novamente.", data?.title, data?.traceId);
    }

    if (status === 403) {
      return syntheticError(status, ErrorCode.FORBIDDEN, "Você não tem permissão para isso.", data?.title, data?.traceId);
    }

    if (status === 404) {
      return syntheticError(status, ErrorCode.NOT_FOUND, "Não encontramos o que você procurava.", data?.title, data?.traceId);
    }

    if (status === 429) {
      return syntheticError(status, ErrorCode.TOO_MANY_REQUESTS, "Muitas tentativas em pouco tempo. Aguarde um instante e tente novamente.", data?.title, data?.traceId);
    }

    return syntheticError(status, ErrorCode.UNEXPECTED, "Ocorreu um erro inesperado. Tente novamente.", data?.title, data?.traceId);
  }

  if (process.env.NODE_ENV !== "production") {
    console.warn("[http] erro fora da requisição", error);
  }

  return syntheticError(null, ErrorCode.UNEXPECTED, "Ocorreu um erro inesperado. Tente novamente.");
}
