/**
 * Códigos de erro que as telas tratam de forma especial (RG-30: códigos em inglês, texto em português).
 * Os do backend são os nomes dos enums de erro (`*ErrorsCode`); os do app são gerados localmente
 * quando a resposta não traz `errors`.
 */
export enum ErrorCode {
  // auth
  INVALID_CREDENTIALS = "InvalidCredentials",
  ACCOUNT_LOCKED = "AccountLocked",
  INVALID_REFRESH_TOKEN = "InvalidRefreshToken",
  INVALID_PAIRING_CODE = "InvalidPairingCode",
  INVALID_PIN = "InvalidPin",
  PIN_LOCKED = "PinLocked",
  NOT_A_MEMBER = "NotAMember",

  // salão
  INVALID_ITEM_STATUS = "InvalidItemStatus",
  ORDER_NOT_FOUND = "OrderNotFound",

  // app
  TOO_MANY_REQUESTS = "TooManyRequests",
  NETWORK_ERROR = "NetworkError",
  UNAUTHORIZED = "Unauthorized",
  FORBIDDEN = "Forbidden",
  NOT_FOUND = "NotFound",
  UNEXPECTED = "Unexpected",
}
