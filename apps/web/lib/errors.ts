export const SEQUENCE_NOT_FOUND = {
  status: "Not Found",
  code: "NOT_FOUND",
  message: "An Authmoji sequence does not exist for this number yet.",
} as const;

export const ACCOUNT_NOT_FOUND = {
  status: "Not Found",
  code: "NOT_FOUND",
  message: "An Authmoji account does not exist for this api key.",
} as const;

export const NOT_AUTHORIZED = {
  status: "Not Authorized",
  code: "NOT_AUTHORIZED",
  message: "Login required.",
} as const;

export const MAX_ATTEMPTS = {
  status: "Too many attempts",
  code: "MAX_ATTEMPTS",
  message: "No attempts remaining. Please resend your code.",
} as const;

export const INCORRECT_SEQUENCE = {
  status: "Incorrect sequence",
  code: "INCORRECT_SEQUENCE",
  message: "Incorrect sequence. Please try again.",
} as const;

export const SUCCESS = {
  status: "Success",
  code: "SUCCESS",
  message: "Success",
} as const;

export const METHOD_NOT_ALLOWED = {
  status: "Not allowed",
  code: "METHOD_NOT_ALLOWED",
  message: "Method not allowed",
} as const;

export const INVALID_TEL = {
  status: "Invalid mobile number",
  code: "INVALID_TEL",
  message: "Please provide a valid mobile number including country code.",
} as const;

export const TOO_MANY_SEQUENCES = {
  status: "Too many sequences",
  code: "TOO_MANY_SEQUENCES",
  message:
    "You have requested too many sequences. Please email support@authmoji.com to resolve this issue.",
} as const;

export const BAD_REQUEST = {
  status: "Bad request",
  code: "BAD_REQUEST",
  message: "Bad request.",
} as const;

export const INVALID_API_KEY = {
  status: "Invalid API key",
  code: "INVALID_API_KEY",
  message: "The API key you provided is not valid.",
} as const;

export const PAYMENT_REQUIRED = {
  status: "Payment required",
  code: "PAYMENT_REQUIRED",
  message: "Please sign up for a paid plan to increase your limits.",
} as const;

export const INTERNAL_ERROR = {
  status: "Something went wrong",
  code: "INTERNAL_ERROR",
  message: "Something went wrong. Please try again.",
} as const;
