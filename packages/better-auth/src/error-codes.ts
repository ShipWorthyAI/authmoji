export interface AuthmojiErrorEntry<K extends string = string> {
  readonly code: K;
  readonly message: string;
  toString: () => K;
}

function defineErrorCodes<const T extends Record<string, string>>(
  codes: T
): { [K in keyof T & string]: AuthmojiErrorEntry<K> } {
  const entries = Object.entries(codes).map(([key, message]) => [
    key,
    {
      code: key,
      message,
      toString: () => key,
    },
  ]);
  return Object.fromEntries(entries) as {
    [K in keyof T & string]: AuthmojiErrorEntry<K>;
  };
}

export const AUTHMOJI_ERROR_CODES = defineErrorCodes({
  OTP_NOT_CONFIGURED: "Authmoji OTP is not configured",
  OTP_HAS_EXPIRED: "Authmoji OTP has expired",
  TOTP_NOT_CONFIGURED: "Authmoji TOTP is not available",
  TOTP_NOT_ENABLED: "Authmoji TOTP is not enabled",
  TOTP_ALREADY_ENABLED: "Authmoji TOTP is already enabled",
  TOTP_CHOICES_DISABLED: "Authmoji TOTP choice grid is disabled",
  AUTHMOJI_NOT_ENABLED: "Authmoji two-factor authentication is not enabled",
  BACKUP_CODES_NOT_ENABLED: "Authmoji backup codes are not enabled",
  INVALID_BACKUP_CODE: "Invalid backup code",
  INVALID_CODE: "Invalid Authmoji sequence",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
    "Too many attempts. Please request a new Authmoji sequence.",
  ACCOUNT_TEMPORARILY_LOCKED:
    "Too many failed verification attempts. Your account is temporarily locked. Please try again later.",
  INVALID_AUTHMOJI_COOKIE: "Invalid Authmoji verification cookie",
  INVALID_PASSWORD: "Invalid password",
  UNAUTHORIZED: "Unauthorized",
});

export type AuthmojiErrorCode = keyof typeof AUTHMOJI_ERROR_CODES;
