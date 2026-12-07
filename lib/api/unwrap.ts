import { AxiosResponse } from "axios";

import { ApiResult } from "./types/ApiResult";
import { ErrorCode } from "./types/ErrorCode";

import { ApiException } from "./ApiException";

/** Extrai `value` do Result<T> devolvido pelo backend. */
export function unwrap<T>(response: AxiosResponse<ApiResult<T>>): T {
  const body = response.data;

  if (!body || body.isSuccess !== true) {
    throw new ApiException({
      status: response.status,
      title: ErrorCode.UNEXPECTED,
      errors: [{
        code: ErrorCode.UNEXPECTED,
        details: "Resposta inesperada do servidor.",
        category: 0,
        property: null,
      }],
    });
  }

  return body.value;
}
