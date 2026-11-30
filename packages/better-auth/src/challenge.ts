import type { GenericEndpointContext, Session } from "better-auth";
import { APIError, getAuthoritativeSessionFromCtx } from "better-auth/api";
import { expireCookie, setSessionCookie } from "better-auth/cookies";
import {
  constantTimeEqual,
  generateRandomString,
  symmetricDecrypt,
  symmetricEncrypt,
} from "better-auth/crypto";
import type { SecretConfig } from "better-auth/crypto";
import { parseUserOutput } from "better-auth/db";

import { AUTHMOJI_ERROR_CODES } from "./error-codes.js";
import type {
  AuthmojiAccountLockoutOptions,
  AuthmojiRecord,
  StoreOTPOption,
  UserWithAuthmoji,
} from "./types.js";

export const AUTHMOJI_COOKIE_NAME = "authmoji_two_factor";
export const AUTHMOJI_TRUST_DEVICE_COOKIE_NAME = "authmoji_trust_device";
export const DEFAULT_TRUST_DEVICE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
export const DEFAULT_AUTHMOJI_COOKIE_MAX_AGE = 600; // 10 minutes

const TEXT_ENCODER = new TextEncoder();

export function getEncryptionKey(
  ctx: GenericEndpointContext
): string | SecretConfig {
  return ctx.context.secretConfig ?? ctx.context.secret;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export async function signHmacBase64Url(
  secret: string,
  payload: string
): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    TEXT_ENCODER.encode(secret),
    { name: "HMAC", hash: { name: "SHA-256" } },
    false,
    ["sign"]
  );
  const signature = await globalThis.crypto.subtle.sign(
    "HMAC",
    key,
    TEXT_ENCODER.encode(payload)
  );
  return bytesToBase64Url(new Uint8Array(signature));
}

export async function verifyHmacBase64Url(
  secret: string,
  payload: string,
  expectedToken: string
): Promise<boolean> {
  const computed = await signHmacBase64Url(secret, payload);
  return constantTimeEqual(
    TEXT_ENCODER.encode(computed),
    TEXT_ENCODER.encode(expectedToken)
  );
}

export async function encodeStoredOTP(
  ctx: GenericEndpointContext,
  canonicalAnswer: string,
  storeOTP: StoreOTPOption
): Promise<string> {
  if (storeOTP === "hashed") {
    return signHmacBase64Url(
      ctx.context.secret,
      `authmoji:otp:${canonicalAnswer}`
    );
  }
  if (storeOTP === "encrypted") {
    return symmetricEncrypt({
      key: getEncryptionKey(ctx),
      data: canonicalAnswer,
    });
  }
  if (typeof storeOTP === "object" && "hash" in storeOTP) {
    return storeOTP.hash(canonicalAnswer);
  }
  if (typeof storeOTP === "object" && "encrypt" in storeOTP) {
    return storeOTP.encrypt(canonicalAnswer);
  }
  return canonicalAnswer;
}

export async function compareStoredOTP(
  ctx: GenericEndpointContext,
  storedValue: string,
  submittedCanonical: string,
  storeOTP: StoreOTPOption
): Promise<boolean> {
  let left: string;
  let right: string;

  if (storeOTP === "hashed") {
    left = storedValue;
    right = await signHmacBase64Url(
      ctx.context.secret,
      `authmoji:otp:${submittedCanonical}`
    );
  } else if (storeOTP === "encrypted") {
    left = await symmetricDecrypt({
      key: getEncryptionKey(ctx),
      data: storedValue,
    });
    right = submittedCanonical;
  } else if (typeof storeOTP === "object" && "hash" in storeOTP) {
    left = storedValue;
    right = await storeOTP.hash(submittedCanonical);
  } else if (typeof storeOTP === "object" && "encrypt" in storeOTP) {
    left = await storeOTP.decrypt(storedValue);
    right = submittedCanonical;
  } else {
    left = storedValue;
    right = submittedCanonical;
  }

  return constantTimeEqual(
    TEXT_ENCODER.encode(left),
    TEXT_ENCODER.encode(right)
  );
}

export async function shouldRequirePassword(
  ctx: GenericEndpointContext,
  userId: string,
  allowPasswordless: boolean
): Promise<boolean> {
  if (!allowPasswordless) {
    return true;
  }
  const credentialAccount =
    await ctx.context.internalAdapter.findCredentialAccount(userId);
  return Boolean(credentialAccount?.password);
}

export async function assertValidPasswordIfRequired(
  ctx: GenericEndpointContext,
  userId: string,
  password: string | undefined,
  allowPasswordless: boolean
): Promise<void> {
  if (!(await shouldRequirePassword(ctx, userId, allowPasswordless))) {
    return;
  }
  if (!password) {
    throw APIError.from("BAD_REQUEST", AUTHMOJI_ERROR_CODES.INVALID_PASSWORD);
  }
  if (password.length > ctx.context.password.config.maxPasswordLength) {
    throw APIError.from("BAD_REQUEST", AUTHMOJI_ERROR_CODES.INVALID_PASSWORD);
  }
  const credentialAccount =
    await ctx.context.internalAdapter.findCredentialAccount(userId);
  if (!credentialAccount?.password) {
    await ctx.context.password.hash(password);
    throw APIError.from("BAD_REQUEST", AUTHMOJI_ERROR_CODES.INVALID_PASSWORD);
  }
  const valid = await ctx.context.password.verify({
    hash: credentialAccount.password,
    password,
  });
  if (!valid) {
    throw APIError.from("BAD_REQUEST", AUTHMOJI_ERROR_CODES.INVALID_PASSWORD);
  }
}

export async function rotateSessionWithUser(
  ctx: GenericEndpointContext,
  currentSession: Session & Record<string, unknown>,
  updatedUser: UserWithAuthmoji
): Promise<Session> {
  const newSession = await ctx.context.internalAdapter.createSession(
    updatedUser.id,
    false,
    currentSession
  );
  await setSessionCookie(ctx, {
    session: newSession,
    user: updatedUser,
  });
  await ctx.context.internalAdapter.deleteSession(currentSession.token);
  return newSession;
}

export async function issueTrustDeviceCookie(
  ctx: GenericEndpointContext,
  userId: string,
  trustDeviceMaxAge: number
): Promise<void> {
  const trustDeviceCookie = ctx.context.createAuthCookie(
    AUTHMOJI_TRUST_DEVICE_COOKIE_NAME,
    { maxAge: trustDeviceMaxAge }
  );
  const trustIdentifier = `authmoji-trust-${generateRandomString(32)}`;
  const token = await signHmacBase64Url(
    ctx.context.secret,
    `${userId}!${trustIdentifier}`
  );
  await ctx.context.internalAdapter.createVerificationValue({
    value: userId,
    identifier: trustIdentifier,
    expiresAt: new Date(Date.now() + trustDeviceMaxAge * 1000),
  });
  await ctx.setSignedCookie(
    trustDeviceCookie.name,
    `${token}!${trustIdentifier}`,
    ctx.context.secret,
    trustDeviceCookie.attributes
  );
}

export async function clearTrustDeviceCookie(
  ctx: GenericEndpointContext,
  trustDeviceMaxAge: number
): Promise<void> {
  const trustCookie = ctx.context.createAuthCookie(
    AUTHMOJI_TRUST_DEVICE_COOKIE_NAME,
    { maxAge: trustDeviceMaxAge }
  );
  const value = await ctx.getSignedCookie(trustCookie.name, ctx.context.secret);
  if (value) {
    const [, trustId] = value.split("!");
    if (trustId) {
      await ctx.context.internalAdapter.deleteVerificationByIdentifier(trustId);
    }
    expireCookie(ctx, trustCookie);
  }
}

export interface AttemptLease {
  recordFailure: () => Promise<void>;
  restore: () => Promise<void>;
}

export interface ResolvedAuthmojiContext {
  session: {
    session: (Session & Record<string, unknown>) | null;
    user: UserWithAuthmoji;
  };
  /** True when completing a pending sign-in 2FA challenge (no active session yet). */
  isSignIn: boolean;
  /** Unique challenge scope key for verification storage. */
  key: string;
  /** Completes the pending sign-in (creating session + optional trust cookie) or returns the active session. */
  complete: (options?: {
    trustDevice?: boolean;
    disableSession?: boolean;
  }) => Promise<{
    token: string | undefined;
    user: UserWithAuthmoji;
  }>;
  /** Atomically reserves an attempt against the pending 2FA sign-in cookie. */
  beginAttempt: (allowedAttempts: number) => Promise<AttemptLease>;
}

export async function resolveAuthmojiContext(
  ctx: GenericEndpointContext,
  trustDeviceMaxAge: number
): Promise<ResolvedAuthmojiContext> {
  const authoritativeSession = await getAuthoritativeSessionFromCtx(ctx);
  const activeSession = authoritativeSession ?? ctx.context.session;

  if (!activeSession) {
    const challengeCookie = ctx.context.createAuthCookie(AUTHMOJI_COOKIE_NAME);
    const signedCookieValue = await ctx.getSignedCookie(
      challengeCookie.name,
      ctx.context.secret
    );
    if (!signedCookieValue) {
      throw APIError.from(
        "UNAUTHORIZED",
        AUTHMOJI_ERROR_CODES.INVALID_AUTHMOJI_COOKIE
      );
    }

    const verificationToken =
      await ctx.context.internalAdapter.findVerificationValue(
        signedCookieValue
      );
    if (
      !verificationToken ||
      new Date(verificationToken.expiresAt).getTime() <= Date.now()
    ) {
      throw APIError.from(
        "UNAUTHORIZED",
        AUTHMOJI_ERROR_CODES.INVALID_AUTHMOJI_COOKIE
      );
    }

    const user: UserWithAuthmoji | null =
      await ctx.context.internalAdapter.findUserById(verificationToken.value);
    if (!user) {
      throw APIError.from(
        "UNAUTHORIZED",
        AUTHMOJI_ERROR_CODES.INVALID_AUTHMOJI_COOKIE
      );
    }

    const dontRememberMe = await ctx.getSignedCookie(
      ctx.context.authCookies.dontRememberToken.name,
      ctx.context.secret
    );

    return {
      session: { session: null, user },
      isSignIn: true,
      key: signedCookieValue,
      complete: async (options) => {
        const consumed =
          await ctx.context.internalAdapter.consumeVerificationValue(
            signedCookieValue
          );
        if (!consumed || consumed.value !== user.id) {
          expireCookie(ctx, challengeCookie);
          throw APIError.from(
            "UNAUTHORIZED",
            AUTHMOJI_ERROR_CODES.INVALID_AUTHMOJI_COOKIE
          );
        }

        // Clean up attempt tracker for this challenge.
        await ctx.context.internalAdapter
          .deleteVerificationByIdentifier(
            `authmoji-attempts-${signedCookieValue}`
          )
          .catch(() => {});

        if (options?.disableSession) {
          expireCookie(ctx, challengeCookie);
          return {
            token: undefined,
            user: parseUserOutput(ctx.context.options, user),
          };
        }

        const newSession = await ctx.context.internalAdapter.createSession(
          consumed.value,
          Boolean(dontRememberMe)
        );
        if (!newSession) {
          throw APIError.from("INTERNAL_SERVER_ERROR", {
            code: "FAILED_TO_CREATE_SESSION",
            message: "Failed to create session",
          });
        }

        await setSessionCookie(ctx, { session: newSession, user });
        expireCookie(ctx, challengeCookie);

        if (options?.trustDevice) {
          await issueTrustDeviceCookie(ctx, user.id, trustDeviceMaxAge);
          expireCookie(ctx, ctx.context.authCookies.dontRememberToken);
        }

        return {
          token: newSession.token,
          user: parseUserOutput(ctx.context.options, user),
        };
      },
      beginAttempt: async (allowedAttempts: number) => {
        const attemptIdentifier = `authmoji-attempts-${signedCookieValue}`;
        const consumed = await ctx.context.internalAdapter
          .consumeVerificationValue(attemptIdentifier)
          .catch(() => null);
        if (!consumed) {
          throw APIError.from(
            "UNAUTHORIZED",
            AUTHMOJI_ERROR_CODES.INVALID_AUTHMOJI_COOKIE
          );
        }

        const parsed = Number(consumed.value);
        const attempts =
          Number.isInteger(parsed) && parsed >= 0 ? parsed : allowedAttempts;

        if (attempts >= allowedAttempts) {
          await ctx.context.internalAdapter
            .consumeVerificationValue(signedCookieValue)
            .catch(() => null);
          expireCookie(ctx, challengeCookie);
          throw APIError.from(
            "BAD_REQUEST",
            AUTHMOJI_ERROR_CODES.TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE
          );
        }

        const rearm = async (count: number) => {
          await ctx.context.internalAdapter
            .createVerificationValue({
              value: String(count),
              identifier: attemptIdentifier,
              expiresAt: verificationToken.expiresAt,
            })
            .catch(() => {});
        };

        return {
          recordFailure: () => rearm(attempts + 1),
          restore: () => rearm(attempts),
        };
      },
    };
  }

  const user = activeSession.user as UserWithAuthmoji;
  return {
    session: {
      session: activeSession.session,
      user,
    },
    isSignIn: false,
    key: `${user.id}!${activeSession.session.id}`,
    complete: () =>
      Promise.resolve({
        token: activeSession.session.token,
        user: parseUserOutput(ctx.context.options, user),
      }),
    beginAttempt: () =>
      Promise.resolve({
        recordFailure: () => Promise.resolve(),
        restore: () => Promise.resolve(),
      }),
  };
}

function resolveLockoutConfig(options?: AuthmojiAccountLockoutOptions) {
  return {
    enabled: options?.enabled ?? true,
    maxFailedAttempts: options?.maxFailedAttempts ?? 10,
    durationMs: (options?.durationSeconds ?? 900) * 1000,
  };
}

export async function assertAuthmojiNotLocked(
  ctx: GenericEndpointContext,
  tableName: string,
  record: AuthmojiRecord,
  lockoutOptions?: AuthmojiAccountLockoutOptions
): Promise<void> {
  const { enabled } = resolveLockoutConfig(lockoutOptions);
  if (!enabled || !record.lockedUntil) {
    return;
  }

  if (new Date(record.lockedUntil).getTime() > Date.now()) {
    throw APIError.from(
      "TOO_MANY_REQUESTS",
      AUTHMOJI_ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED
    );
  }

  await ctx.context.adapter.update({
    model: tableName,
    where: [{ field: "id", value: record.id }],
    update: {
      failedVerificationCount: 0,
      lockedUntil: null,
    },
  });
}

export async function recordAuthmojiFailure(
  ctx: GenericEndpointContext,
  tableName: string,
  record: AuthmojiRecord,
  lockoutOptions?: AuthmojiAccountLockoutOptions
): Promise<void> {
  const { enabled, maxFailedAttempts, durationMs } =
    resolveLockoutConfig(lockoutOptions);
  if (!enabled) {
    return;
  }

  let nextCount: number;
  if (typeof ctx.context.adapter.incrementOne === "function") {
    const updated = await ctx.context.adapter.incrementOne<AuthmojiRecord>({
      model: tableName,
      where: [{ field: "id", value: record.id }],
      increment: { failedVerificationCount: 1 },
    });
    nextCount =
      updated?.failedVerificationCount ??
      (record.failedVerificationCount ?? 0) + 1;
  } else {
    nextCount = (record.failedVerificationCount ?? 0) + 1;
    await ctx.context.adapter.update({
      model: tableName,
      where: [{ field: "id", value: record.id }],
      update: { failedVerificationCount: nextCount },
    });
  }

  if (nextCount >= maxFailedAttempts) {
    await ctx.context.adapter.update({
      model: tableName,
      where: [{ field: "id", value: record.id }],
      update: { lockedUntil: new Date(Date.now() + durationMs) },
    });
  }
}

export async function resetAuthmojiFailures(
  ctx: GenericEndpointContext,
  tableName: string,
  record: AuthmojiRecord,
  lockoutOptions?: AuthmojiAccountLockoutOptions
): Promise<void> {
  const { enabled } = resolveLockoutConfig(lockoutOptions);
  if (!enabled) {
    return;
  }

  await ctx.context.adapter.update({
    model: tableName,
    where: [{ field: "id", value: record.id }],
    update: {
      failedVerificationCount: 0,
      lockedUntil: null,
    },
  });
}
