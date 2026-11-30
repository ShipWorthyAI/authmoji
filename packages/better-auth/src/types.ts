import type {
  GenericEndpointContext,
  InferOptionSchema,
  User,
} from "better-auth";
import type { GroupKey } from "emojibase";

import type { EmojiPoolInput } from "./emojis.js";
import type { authmojiSchema } from "./schema.js";
import type { TOTPAlgorithm } from "./totp.js";

export type Awaitable<T> = T | Promise<T>;

export type AuthmojiMethod = "otp" | "totp";

export interface UserWithAuthmoji extends User {
  authmojiEnabled?: boolean | null;
}

export interface AuthmojiRecord {
  id: string;
  userId: string;
  secret: string;
  backupCodes: string;
  verified: boolean;
  lastTotpCounter?: number | null;
  failedVerificationCount?: number | null;
  lockedUntil?: Date | null;
}

export type StoreOTPOption =
  | "plain"
  | "encrypted"
  | "hashed"
  | { hash: (token: string) => Awaitable<string> }
  | {
      encrypt: (token: string) => Awaitable<string>;
      decrypt: (token: string) => Awaitable<string>;
    };

export type StoreBackupCodesOption =
  | "plain"
  | "encrypted"
  | {
      encrypt: (data: string) => Awaitable<string>;
      decrypt: (data: string) => Awaitable<string>;
    };

export interface SendAuthmojiOTPData {
  /** Authenticated or signing-in user receiving the OTP. */
  user: UserWithAuthmoji;
  /** Ordered emoji answer sequence (e.g. `["😍", "🤩", "🍣"]`). */
  emojis: string[];
  /** Concatenated emoji answer string (e.g. `"😍🤩🍣"`). */
  code: string;
  /** Shuffled tap-grid options returned to the client UI. */
  choices: string[];
  /** Timestamp when this OTP expires. */
  expiresAt: Date;
}

export interface AuthmojiOTPOptions {
  /**
   * Deliver the generated emoji OTP to the user via SMS, email, push, Slack, etc.
   * OTP is enabled whenever `sendOTP` is provided.
   */
  sendOTP?: (
    data: SendAuthmojiOTPData,
    ctx: GenericEndpointContext
  ) => Awaitable<void>;
  /**
   * Number of emojis in the OTP answer sequence.
   * @default 3
   */
  length?: number;
  /**
   * Number of shuffled emoji tiles returned as tap-grid choices.
   * Set to `0` to disable returning choices.
   * @default 8
   */
  choiceCount?: number;
  /**
   * Validity period of an OTP in minutes.
   * @default 5
   */
  period?: number;
  /**
   * Maximum verification attempts per OTP before it is invalidated.
   * @default 3
   */
  allowedAttempts?: number;
  /**
   * How OTP answers are stored in Better Auth's verification table.
   * @default "hashed"
   */
  storeOTP?: StoreOTPOption;
}

export interface AuthmojiTOTPOptions {
  /**
   * Disable TOTP entirely (for OTP-only deployments).
   * @default false
   */
  disable?: boolean;
  /**
   * Number of emojis in each TOTP code.
   * @default 3
   */
  length?: number;
  /**
   * Number of shuffled emoji tiles returned by `get-totp-challenge`.
   * Set to `0` to disable choice grids for TOTP.
   * @default 8
   */
  choiceCount?: number;
  /**
   * Time step period in seconds.
   * @default 30
   */
  period?: number;
  /**
   * Clock-skew window in time steps (`±window`).
   * @default 1
   */
  window?: number;
  /**
   * HMAC hash algorithm for TOTP derivation.
   * @default "SHA-256"
   */
  algorithm?: TOTPAlgorithm;
  /**
   * Reject re-use of a previously accepted TOTP counter.
   * @default true
   */
  preventReplay?: boolean;
  /**
   * Maximum TOTP verification attempts per sign-in challenge.
   * @default 5
   */
  allowedAttempts?: number;
  /**
   * Secret size in bytes when enrolling TOTP.
   * @default 20
   */
  secretByteLength?: number;
}

export interface AuthmojiBackupCodeOptions {
  /**
   * Number of backup codes to generate.
   * @default 10
   */
  amount?: number;
  /**
   * Character length of alphanumeric backup codes, or emoji count for `"emoji"` format.
   * @default 10 (alphanumeric) or 6 (emoji)
   */
  length?: number;
  /**
   * Format of generated backup codes.
   * @default "alphanumeric"
   */
  format?: "alphanumeric" | "emoji";
  /**
   * Custom backup code generator.
   */
  customBackupCodesGenerate?: () => string[];
  /**
   * How backup codes are stored in the database.
   * @default "encrypted"
   */
  storeBackupCodes?: StoreBackupCodesOption;
}

export interface AuthmojiAccountLockoutOptions {
  /**
   * Whether consecutive failed verification attempts lock the account.
   * @default true
   */
  enabled?: boolean;
  /**
   * Consecutive failed attempts across challenges before temporary lockout.
   * @default 10
   */
  maxFailedAttempts?: number;
  /**
   * Lockout duration in seconds.
   * @default 900 (15 minutes)
   */
  durationSeconds?: number;
}

export interface AuthmojiOptions {
  /**
   * Application / issuer name used in `authmoji://totp/...` URIs.
   * Falls back to Better Auth's `appName`.
   */
  issuer?: string;
  /**
   * Custom emoji alphabet or Emojibase dataset (`CompactEmoji[]` / `Emoji[]`)
   * shared by OTP and TOTP. Defaults to `emojibase-data/en/compact.json`.
   */
  emojis?: EmojiPoolInput;
  /**
   * Optional Emojibase group filter (e.g. `["smileys-emotion", "animals-nature", "food-drink"]`)
   * applied to the emoji dataset.
   */
  emojiGroups?: readonly GroupKey[];
  /**
   * OTP (one-time emoji sequence) configuration.
   */
  otpOptions?: AuthmojiOTPOptions;
  /**
   * TOTP (time-based emoji sequence) configuration.
   */
  totpOptions?: AuthmojiTOTPOptions;
  /**
   * Recovery backup codes configuration.
   */
  backupCodeOptions?: AuthmojiBackupCodeOptions;
  /**
   * Skip initial TOTP verification when calling `/authmoji/enable`.
   * @default false
   */
  skipVerificationOnEnable?: boolean;
  /**
   * Allow enabling, managing, and disabling Authmoji without a password when
   * the user has no credential account (e.g. OAuth/passkey-only users).
   * Users with a password still must verify it.
   * @default false
   */
  allowPasswordless?: boolean;
  /**
   * Additional sign-in paths to intercept for Authmoji 2FA.
   * By default intercepts `/sign-in/email`, `/sign-in/username`, and `/sign-in/phone-number`.
   */
  signInPaths?: string[];
  /**
   * Maximum age (in seconds) for the pending Authmoji challenge cookie.
   * @default 600 (10 minutes)
   */
  authmojiCookieMaxAge?: number;
  /**
   * Maximum age (in seconds) for the trusted device cookie.
   * @default 2592000 (30 days)
   */
  trustDeviceMaxAge?: number;
  /**
   * Account-level lockout for repeated failed verification attempts.
   */
  accountLockout?: AuthmojiAccountLockoutOptions;
  /**
   * Custom table name for Authmoji records.
   * @default "authmoji"
   */
  authmojiTable?: string;
  /**
   * Custom schema overrides for the Authmoji plugin tables and fields.
   */
  schema?: InferOptionSchema<typeof authmojiSchema>;
}

export interface AuthmojiRedirectContext {
  methods: AuthmojiMethod[];
  twoFactorMethods: AuthmojiMethod[];
}

export interface AuthmojiClientOptions {
  /**
   * Callback invoked when sign-in requires an Authmoji second-factor challenge.
   */
  onTwoFactorRedirect?: (context: AuthmojiRedirectContext) => Awaitable<void>;
  /**
   * Page URL to redirect to when sign-in requires Authmoji verification
   * (used when `onTwoFactorRedirect` is not provided).
   */
  twoFactorPage?: string;
}
