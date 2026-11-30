import type { BetterAuthPlugin, GenericEndpointContext } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getAuthoritativeSessionFromCtx,
  sensitiveSessionMiddleware,
  sessionMiddleware,
} from "better-auth/api";
import { deleteSessionCookie, expireCookie } from "better-auth/cookies";
import {
  generateRandomString,
  symmetricDecrypt,
  symmetricEncrypt,
} from "better-auth/crypto";
import { mergeSchema, parseUserOutput } from "better-auth/db";
import * as z from "zod";

import {
  decodeBackupCodes,
  encodeBackupCodes,
  generateBackupCodes,
  verifyAndConsumeBackupCode,
} from "./backup-codes.js";
import {
  assertAuthmojiNotLocked,
  assertValidPasswordIfRequired,
  AUTHMOJI_COOKIE_NAME,
  AUTHMOJI_TRUST_DEVICE_COOKIE_NAME,
  clearTrustDeviceCookie,
  compareStoredOTP,
  DEFAULT_AUTHMOJI_COOKIE_MAX_AGE,
  DEFAULT_TRUST_DEVICE_MAX_AGE,
  encodeStoredOTP,
  getEncryptionKey,
  issueTrustDeviceCookie,
  recordAuthmojiFailure,
  resetAuthmojiFailures,
  resolveAuthmojiContext,
  rotateSessionWithUser,
  verifyHmacBase64Url,
} from "./challenge.js";
import {
  assertValidEmojiPool,
  canonicalizeEmojiSequence,
  generateEmojiChallenge,
  parseEmojiSequence,
  resolveEmojiPool,
} from "./emojis.js";
import { AUTHMOJI_ERROR_CODES } from "./error-codes.js";
import { authmojiSchema } from "./schema.js";
import {
  createAuthmojiTOTPURI,
  generateEmojiTOTP,
  generateEmojiTOTPChoices,
  generateTOTPSecret,
  verifyEmojiTOTP,
} from "./totp.js";
import type {
  AuthmojiMethod,
  AuthmojiOptions,
  AuthmojiRecord,
  UserWithAuthmoji,
} from "./types.js";

const DEFAULT_SIGN_IN_PATHS = [
  "/sign-in/email",
  "/sign-in/username",
  "/sign-in/phone-number",
] as const;

interface SignInAuthmojiState {
  requiresAuthmoji: boolean;
  trustDeviceCookie: string | null;
}

const signInAuthmojiStates = new WeakMap<
  object,
  Promise<SignInAuthmojiState>
>();

async function readSignInAuthmojiState(
  ctx: GenericEndpointContext,
  trustDeviceMaxAge: number
): Promise<SignInAuthmojiState> {
  const data = ctx.context.newSession;
  const user = data?.user as UserWithAuthmoji | undefined;
  if (!user?.authmojiEnabled) {
    return { requiresAuthmoji: false, trustDeviceCookie: null };
  }

  const cookie = ctx.context.createAuthCookie(
    AUTHMOJI_TRUST_DEVICE_COOKIE_NAME,
    { maxAge: trustDeviceMaxAge }
  );
  const trustDeviceCookie = await ctx.getSignedCookie(
    cookie.name,
    ctx.context.secret
  );
  if (!trustDeviceCookie) {
    return { requiresAuthmoji: true, trustDeviceCookie: null };
  }

  const [token, trustIdentifier] = trustDeviceCookie.split("!");
  if (!token || !trustIdentifier) {
    return { requiresAuthmoji: true, trustDeviceCookie };
  }

  const isValidSignature = await verifyHmacBase64Url(
    ctx.context.secret,
    `${user.id}!${trustIdentifier}`,
    token
  );
  if (!isValidSignature) {
    return { requiresAuthmoji: true, trustDeviceCookie };
  }

  const verificationRecord =
    await ctx.context.internalAdapter.findVerificationValue(trustIdentifier);
  const isStillTrusted =
    Boolean(verificationRecord) &&
    verificationRecord!.value === user.id &&
    new Date(verificationRecord!.expiresAt).getTime() > Date.now();

  return {
    requiresAuthmoji: !isStillTrusted,
    trustDeviceCookie,
  };
}

interface StoredOTPPayload {
  answer: string;
  attempts: number;
}

function serializeOTPPayload(payload: StoredOTPPayload): string {
  return JSON.stringify(payload);
}

function parseOTPPayload(raw: string): StoredOTPPayload | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "answer" in parsed &&
      "attempts" in parsed &&
      typeof parsed.answer === "string" &&
      typeof parsed.attempts === "number" &&
      Number.isInteger(parsed.attempts) &&
      parsed.attempts >= 0
    ) {
      return { answer: parsed.answer, attempts: parsed.attempts };
    }
    return null;
  } catch {
    return null;
  }
}

const emojiVerificationBodySchema = z
  .object({
    code: z.string().optional().meta({
      description:
        'Emoji sequence as a string (concatenated or comma-separated), e.g. "😍🤩🍣" or "😍,🤩,🍣".',
    }),
    emojis: z.array(z.string()).optional().meta({
      description: 'Ordered emoji array, e.g. ["😍", "🤩", "🍣"].',
    }),
    trustDevice: z.boolean().optional().meta({
      description:
        "If true, sets a trusted-device cookie so subsequent sign-ins skip Authmoji verification until it expires.",
    }),
  })
  .refine(
    (data) =>
      (typeof data.code === "string" && data.code.trim().length > 0) ||
      (Array.isArray(data.emojis) && data.emojis.length > 0),
    { message: "Either 'code' or 'emojis' must be provided." }
  );

/**
 * Authmoji plugin for Better Auth.
 *
 * Adds self-hosted emoji-based OTP and TOTP two-factor authentication,
 * tap-grid challenges, recovery backup codes, trusted devices, and account
 * lockout on top of Better Auth's adapter, session, and verification primitives.
 */
export const authmoji = (options?: AuthmojiOptions) => {
  const tableName = options?.authmojiTable ?? "authmoji";
  const emojiPool = resolveEmojiPool(options?.emojis, options?.emojiGroups);
  const allowPasswordless = options?.allowPasswordless ?? false;
  const skipVerificationOnEnable = options?.skipVerificationOnEnable ?? false;
  const trustDeviceMaxAge =
    options?.trustDeviceMaxAge ?? DEFAULT_TRUST_DEVICE_MAX_AGE;
  const authmojiCookieMaxAge =
    options?.authmojiCookieMaxAge ?? DEFAULT_AUTHMOJI_COOKIE_MAX_AGE;

  const otpLength = options?.otpOptions?.length ?? 3;
  const otpChoiceCount = options?.otpOptions?.choiceCount ?? 8;
  const otpPeriodMs = (options?.otpOptions?.period ?? 5) * 60 * 1000;
  const otpAllowedAttempts = options?.otpOptions?.allowedAttempts ?? 3;
  const otpStoreMode = options?.otpOptions?.storeOTP ?? "hashed";

  const totpDisabled = options?.totpOptions?.disable ?? false;
  const totpLength = options?.totpOptions?.length ?? 3;
  const totpChoiceCount = options?.totpOptions?.choiceCount ?? 8;
  const totpPeriod = options?.totpOptions?.period ?? 30;
  const totpWindow = options?.totpOptions?.window ?? 1;
  const totpAlgorithm = options?.totpOptions?.algorithm ?? "SHA-256";
  const totpPreventReplay = options?.totpOptions?.preventReplay ?? true;
  const totpAllowedAttempts = options?.totpOptions?.allowedAttempts ?? 5;
  const totpSecretByteLength = options?.totpOptions?.secretByteLength ?? 20;

  const backupCodeOptions = {
    storeBackupCodes: "encrypted" as const,
    ...options?.backupCodeOptions,
  };

  // Eagerly validate emoji pool and lengths at startup.
  if (otpChoiceCount > 0 && otpChoiceCount < otpLength) {
    throw new RangeError(
      `Authmoji otpOptions.choiceCount (${otpChoiceCount}) must be 0 or >= otpOptions.length (${otpLength}).`
    );
  }
  if (!totpDisabled && totpChoiceCount > 0 && totpChoiceCount < totpLength) {
    throw new RangeError(
      `Authmoji totpOptions.choiceCount (${totpChoiceCount}) must be 0 or >= totpOptions.length (${totpLength}).`
    );
  }
  const requiredPoolSize = Math.max(
    otpLength,
    otpChoiceCount,
    totpDisabled ? 0 : totpLength,
    totpDisabled ? 0 : totpChoiceCount,
    backupCodeOptions.format === "emoji" ? (backupCodeOptions.length ?? 6) : 0
  );
  assertValidEmojiPool(emojiPool, Math.max(1, requiredPoolSize));

  const signInPaths = new Set<string>([
    ...DEFAULT_SIGN_IN_PATHS,
    ...(options?.signInPaths ?? []),
  ]);

  const passwordSchema = z.string().meta({ description: "User password" });
  const methodField = z.enum(["otp", "totp"]).default("totp").meta({
    description:
      "Authmoji 2FA method to enable. 'totp' generates an emoji TOTP secret and backup codes; 'otp' enables out-of-band emoji OTP codes immediately.",
  });
  const issuerField = z
    .string()
    .optional()
    .meta({ description: "Custom issuer for the Authmoji TOTP URI" });

  const enableBodySchema = allowPasswordless
    ? z.object({
        password: passwordSchema.optional(),
        method: methodField,
        issuer: issuerField,
      })
    : z.object({
        password: passwordSchema,
        method: methodField,
        issuer: issuerField,
      });

  const passwordOnlyBodySchema = allowPasswordless
    ? z.object({ password: passwordSchema.optional() })
    : z.object({ password: passwordSchema });

  async function findAuthmojiRecord(
    ctx: GenericEndpointContext,
    userId: string
  ): Promise<AuthmojiRecord | null> {
    return ctx.context.adapter.findOne<AuthmojiRecord>({
      model: tableName,
      where: [{ field: "userId", value: userId }],
    });
  }

  function getSignInAuthmojiState(
    ctx: GenericEndpointContext
  ): Promise<SignInAuthmojiState> {
    const existing = signInAuthmojiStates.get(ctx.context);
    if (existing) {
      return existing;
    }
    const pending = readSignInAuthmojiState(ctx, trustDeviceMaxAge);
    signInAuthmojiStates.set(ctx.context, pending);
    return pending;
  }

  return {
    id: "authmoji",
    endpoints: {
      /**
       * POST `/authmoji/enable`
       *
       * Enables Authmoji 2FA for the authenticated user using either `"totp"`
       * (returns a Base32 secret, `authmoji://totp/...` URI, and backup codes)
       * or `"otp"` (enables out-of-band emoji OTP delivery immediately).
       */
      enableAuthmoji: createAuthEndpoint(
        "/authmoji/enable",
        {
          method: "POST",
          body: enableBodySchema,
          use: [sessionMiddleware],
          metadata: {
            openapi: {
              summary: "Enable Authmoji two-factor authentication",
              description:
                "Enable Authmoji 2FA via emoji TOTP or emoji OTP for the signed-in user.",
            },
          },
        },
        async (ctx) => {
          const session =
            (await getAuthoritativeSessionFromCtx(ctx)) ?? ctx.context.session;
          if (!session) {
            throw APIError.from(
              "UNAUTHORIZED",
              AUTHMOJI_ERROR_CODES.UNAUTHORIZED
            );
          }

          const user = session.user as UserWithAuthmoji;
          const { password, method, issuer } = ctx.body;

          await assertValidPasswordIfRequired(
            ctx,
            user.id,
            password,
            allowPasswordless
          );

          if (method === "otp" && !options?.otpOptions?.sendOTP) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.OTP_NOT_CONFIGURED
            );
          }
          if (method === "totp" && totpDisabled) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_NOT_CONFIGURED
            );
          }

          if (method === "otp") {
            const updatedUser =
              await ctx.context.internalAdapter.updateUser<UserWithAuthmoji>(
                user.id,
                { authmojiEnabled: true }
              );
            await rotateSessionWithUser(ctx, session.session, updatedUser);
            return ctx.json({ method: "otp" as const });
          }

          const existing = await findAuthmojiRecord(ctx, user.id);
          if (existing && existing.verified) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_ALREADY_ENABLED
            );
          }

          const encryptionKey = getEncryptionKey(ctx);
          const secret = generateTOTPSecret(totpSecretByteLength);
          const encryptedSecret = await symmetricEncrypt({
            key: encryptionKey,
            data: secret,
          });
          const backupCodes = await generateBackupCodes(
            encryptionKey,
            backupCodeOptions,
            emojiPool
          );

          if (skipVerificationOnEnable) {
            const updatedUser =
              await ctx.context.internalAdapter.updateUser<UserWithAuthmoji>(
                user.id,
                { authmojiEnabled: true }
              );
            await rotateSessionWithUser(ctx, session.session, updatedUser);
          }

          const recordData = {
            secret: encryptedSecret,
            backupCodes: backupCodes.encryptedBackupCodes,
            verified: skipVerificationOnEnable,
            lastTotpCounter: null,
            failedVerificationCount: 0,
            lockedUntil: null,
          };

          if (existing) {
            await ctx.context.adapter.update({
              model: tableName,
              where: [{ field: "id", value: existing.id }],
              update: recordData,
            });
          } else {
            await ctx.context.adapter.create({
              model: tableName,
              data: {
                ...recordData,
                userId: user.id,
              },
            });
          }

          const totpURI = createAuthmojiTOTPURI({
            secret,
            issuer: issuer || options?.issuer || ctx.context.appName,
            accountName: user.email,
            period: totpPeriod,
            length: totpLength,
            algorithm: totpAlgorithm,
          });

          return ctx.json({
            method: "totp" as const,
            secret,
            totpURI,
            backupCodes: backupCodes.backupCodes,
            period: totpPeriod,
            length: totpLength,
          });
        }
      ),

      /**
       * POST `/authmoji/disable`
       *
       * Disables Authmoji 2FA, removes stored TOTP/backup secrets, and revokes
       * any trusted-device cookie for the user.
       */
      disableAuthmoji: createAuthEndpoint(
        "/authmoji/disable",
        {
          method: "POST",
          body: passwordOnlyBodySchema,
          use: [sensitiveSessionMiddleware],
          metadata: {
            openapi: {
              summary: "Disable Authmoji two-factor authentication",
              description:
                "Disable Authmoji 2FA and delete stored TOTP secrets and backup codes.",
            },
          },
        },
        async (ctx) => {
          const user = ctx.context.session.user as UserWithAuthmoji;
          await assertValidPasswordIfRequired(
            ctx,
            user.id,
            ctx.body.password,
            allowPasswordless
          );

          const updatedUser =
            await ctx.context.internalAdapter.updateUser<UserWithAuthmoji>(
              user.id,
              { authmojiEnabled: false }
            );

          await ctx.context.adapter.delete({
            model: tableName,
            where: [{ field: "userId", value: updatedUser.id }],
          });

          await rotateSessionWithUser(
            ctx,
            ctx.context.session.session,
            updatedUser
          );
          await clearTrustDeviceCookie(ctx, trustDeviceMaxAge);

          return ctx.json({ status: true });
        }
      ),

      /**
       * GET `/authmoji/status`
       *
       * Returns the current user's Authmoji 2FA enrollment state and available methods.
       */
      getAuthmojiStatus: createAuthEndpoint(
        "/authmoji/status",
        {
          method: "GET",
          use: [sessionMiddleware],
          metadata: {
            openapi: {
              summary: "Get Authmoji status",
              description:
                "Returns whether Authmoji 2FA is enabled and which methods (OTP/TOTP) are active.",
            },
          },
        },
        async (ctx) => {
          const user = ctx.context.session.user as UserWithAuthmoji;
          const record = await findAuthmojiRecord(ctx, user.id);
          const totpVerified = Boolean(!totpDisabled && record?.verified);
          const methods: AuthmojiMethod[] = [];
          if (totpVerified) {
            methods.push("totp");
          }
          if (options?.otpOptions?.sendOTP && user.authmojiEnabled) {
            methods.push("otp");
          }

          return ctx.json({
            enabled: Boolean(user.authmojiEnabled),
            methods,
            totpVerified,
            hasBackupCodes: Boolean(record?.backupCodes),
          });
        }
      ),

      /**
       * POST `/authmoji/send-otp`
       *
       * Generates a random emoji OTP sequence, delivers the answer via the
       * developer's `otpOptions.sendOTP` callback, and returns the shuffled
       * tap-grid `choices` (never the answer) to the client.
       */
      sendAuthmojiOTP: createAuthEndpoint(
        "/authmoji/send-otp",
        {
          method: "POST",
          body: z
            .object({
              trustDevice: z.boolean().optional(),
            })
            .optional(),
          metadata: {
            openapi: {
              summary: "Send Authmoji OTP",
              description:
                "Generate an emoji OTP challenge, send the secret sequence via sendOTP, and return shuffled tap-grid choices.",
            },
          },
        },
        async (ctx) => {
          const sendOTP = options?.otpOptions?.sendOTP;
          if (!sendOTP) {
            ctx.context.logger.error(
              "Authmoji sendOTP is not configured. Provide otpOptions.sendOTP when creating the authmoji plugin."
            );
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.OTP_NOT_CONFIGURED
            );
          }

          const { session, key } = await resolveAuthmojiContext(
            ctx,
            trustDeviceMaxAge
          );
          const challenge = generateEmojiChallenge({
            emojis: emojiPool,
            length: otpLength,
            choiceCount: otpChoiceCount,
          });
          const canonicalAnswer = canonicalizeEmojiSequence(challenge.emojis);
          const storedAnswer = await encodeStoredOTP(
            ctx,
            canonicalAnswer,
            otpStoreMode
          );
          const expiresAt = new Date(Date.now() + otpPeriodMs);

          // Invalidate any previous OTP for this challenge scope.
          await ctx.context.internalAdapter
            .deleteVerificationByIdentifier(`authmoji-otp-${key}`)
            .catch(() => {});

          await ctx.context.internalAdapter.createVerificationValue({
            identifier: `authmoji-otp-${key}`,
            value: serializeOTPPayload({
              answer: storedAnswer,
              attempts: 0,
            }),
            expiresAt,
          });

          const delivery = sendOTP(
            {
              user: session.user,
              emojis: challenge.emojis,
              code: challenge.code,
              choices: challenge.choices,
              expiresAt,
            },
            ctx
          );

          if (delivery instanceof Promise) {
            await ctx.context.runInBackgroundOrAwait(
              delivery.catch((error) => {
                ctx.context.logger.error("Failed to send Authmoji OTP", error);
              })
            );
          }

          return ctx.json({
            status: true,
            choices: challenge.choices,
            length: otpLength,
            expiresAt: expiresAt.toISOString(),
          });
        }
      ),

      /**
       * POST `/authmoji/verify-otp`
       *
       * Verifies a submitted emoji OTP sequence (as `code` string or `emojis`
       * array) against the active challenge.
       */
      verifyAuthmojiOTP: createAuthEndpoint(
        "/authmoji/verify-otp",
        {
          method: "POST",
          body: emojiVerificationBodySchema,
          metadata: {
            openapi: {
              summary: "Verify Authmoji OTP",
              description: "Verify a submitted emoji OTP sequence.",
            },
          },
        },
        async (ctx) => {
          const { session, isSignIn, key, complete, beginAttempt } =
            await resolveAuthmojiContext(ctx, trustDeviceMaxAge);

          const record = isSignIn
            ? await findAuthmojiRecord(ctx, session.user.id)
            : null;
          if (record) {
            await assertAuthmojiNotLocked(
              ctx,
              tableName,
              record,
              options?.accountLockout
            );
          }

          const otpIdentifier = `authmoji-otp-${key}`;
          const consumed =
            await ctx.context.internalAdapter.consumeVerificationValue(
              otpIdentifier
            );
          if (!consumed) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.OTP_HAS_EXPIRED
            );
          }

          const payload = parseOTPPayload(consumed.value);
          if (!payload) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.OTP_HAS_EXPIRED
            );
          }

          if (payload.attempts >= otpAllowedAttempts) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE
            );
          }

          const maxChallengeAttempts = Math.max(otpAllowedAttempts * 2, 5);
          const attempt = isSignIn
            ? await beginAttempt(maxChallengeAttempts)
            : null;

          let isMatch: boolean;
          try {
            const submittedInput = ctx.body.emojis ?? ctx.body.code ?? "";
            const parsed = parseEmojiSequence(submittedInput, emojiPool);
            isMatch =
              parsed !== null &&
              parsed.length === otpLength &&
              (await compareStoredOTP(
                ctx,
                payload.answer,
                canonicalizeEmojiSequence(parsed),
                otpStoreMode
              ));
          } catch (error) {
            await attempt?.restore();
            throw error;
          }

          if (!isMatch) {
            await attempt?.recordFailure();
            const nextAttempts = payload.attempts + 1;
            if (record) {
              await recordAuthmojiFailure(
                ctx,
                tableName,
                record,
                options?.accountLockout
              );
            }

            if (nextAttempts >= otpAllowedAttempts) {
              throw APIError.from(
                "BAD_REQUEST",
                AUTHMOJI_ERROR_CODES.TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE
              );
            }

            await ctx.context.internalAdapter.createVerificationValue({
              identifier: otpIdentifier,
              value: serializeOTPPayload({
                answer: payload.answer,
                attempts: nextAttempts,
              }),
              expiresAt: consumed.expiresAt,
            });

            throw APIError.from(
              "UNAUTHORIZED",
              AUTHMOJI_ERROR_CODES.INVALID_CODE
            );
          }

          if (record) {
            await resetAuthmojiFailures(
              ctx,
              tableName,
              record,
              options?.accountLockout
            );
          }

          if (!session.user.authmojiEnabled) {
            if (!session.session) {
              throw APIError.from("BAD_REQUEST", {
                code: "FAILED_TO_CREATE_SESSION",
                message: "Failed to create session",
              });
            }
            const updatedUser =
              await ctx.context.internalAdapter.updateUser<UserWithAuthmoji>(
                session.user.id,
                { authmojiEnabled: true }
              );
            const newSession = await rotateSessionWithUser(
              ctx,
              session.session,
              updatedUser
            );
            return ctx.json({
              token: newSession.token,
              user: parseUserOutput(ctx.context.options, updatedUser),
            });
          }

          const completed = await complete({
            trustDevice: ctx.body.trustDevice,
          });
          return ctx.json(completed);
        }
      ),

      /**
       * Server-only helper `auth.api.generateAuthmojiTOTP`
       *
       * Computes the current emoji TOTP sequence for a Base32 secret.
       * Not exposed over HTTP.
       */
      generateAuthmojiTOTP: createAuthEndpoint.serverOnly(
        {
          method: "POST",
          body: z.object({
            secret: z.string().meta({
              description: "Base32 TOTP secret to generate a code for",
            }),
            timestamp: z
              .number()
              .optional()
              .meta({ description: "Optional Unix timestamp in milliseconds" }),
          }),
        },
        async (ctx) => {
          if (totpDisabled) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_NOT_CONFIGURED
            );
          }

          return generateEmojiTOTP(ctx.body.secret, {
            emojis: emojiPool,
            length: totpLength,
            period: totpPeriod,
            algorithm: totpAlgorithm,
            timestamp: ctx.body.timestamp,
          });
        }
      ),

      /**
       * POST `/authmoji/get-totp-uri`
       *
       * Re-fetches the user's `authmoji://totp/...` setup URI and Base32 secret
       * after verifying their password.
       */
      getAuthmojiTOTPURI: createAuthEndpoint(
        "/authmoji/get-totp-uri",
        {
          method: "POST",
          use: [sessionMiddleware],
          body: passwordOnlyBodySchema,
          metadata: {
            openapi: {
              summary: "Get Authmoji TOTP URI",
              description:
                "Retrieve the authenticated user's Authmoji TOTP setup URI and Base32 secret.",
            },
          },
        },
        async (ctx) => {
          if (totpDisabled) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_NOT_CONFIGURED
            );
          }

          const user = ctx.context.session.user as UserWithAuthmoji;
          await assertValidPasswordIfRequired(
            ctx,
            user.id,
            ctx.body.password,
            allowPasswordless
          );

          const record = await findAuthmojiRecord(ctx, user.id);
          if (!record) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_NOT_ENABLED
            );
          }

          const secret = await symmetricDecrypt({
            key: getEncryptionKey(ctx),
            data: record.secret,
          });

          const totpURI = createAuthmojiTOTPURI({
            secret,
            issuer: options?.issuer || ctx.context.appName,
            accountName: user.email,
            period: totpPeriod,
            length: totpLength,
            algorithm: totpAlgorithm,
          });

          return ctx.json({
            totpURI,
            secret,
            period: totpPeriod,
            length: totpLength,
          });
        }
      ),

      /**
       * POST `/authmoji/get-totp-challenge`
       *
       * Returns a deterministically shuffled emoji tap-grid (`choices`) for the
       * current TOTP time step. Repeated calls within the same step yield the
       * exact same grid to prevent set-intersection leakage.
       */
      getAuthmojiTOTPChallenge: createAuthEndpoint(
        "/authmoji/get-totp-challenge",
        {
          method: "POST",
          metadata: {
            openapi: {
              summary: "Get Authmoji TOTP tap-grid challenge",
              description:
                "Returns the deterministic shuffled emoji choices for the current TOTP time step.",
            },
          },
        },
        async (ctx) => {
          if (totpDisabled) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_NOT_CONFIGURED
            );
          }
          if (totpChoiceCount === 0) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_CHOICES_DISABLED
            );
          }

          const { session, isSignIn } = await resolveAuthmojiContext(
            ctx,
            trustDeviceMaxAge
          );
          const record = await findAuthmojiRecord(ctx, session.user.id);
          if (!record || (isSignIn && !record.verified)) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_NOT_ENABLED
            );
          }

          const secret = await symmetricDecrypt({
            key: getEncryptionKey(ctx),
            data: record.secret,
          });

          const challenge = await generateEmojiTOTPChoices(secret, {
            emojis: emojiPool,
            length: totpLength,
            choiceCount: totpChoiceCount,
            period: totpPeriod,
            algorithm: totpAlgorithm,
          });

          return ctx.json({
            choices: challenge.choices,
            length: challenge.length,
            period: challenge.period,
            expiresAt: new Date(challenge.expiresAt).toISOString(),
          });
        }
      ),

      /**
       * POST `/authmoji/verify-totp`
       *
       * Verifies an emoji TOTP code (for initial enrollment confirmation,
       * sign-in 2FA completion, or step-up verification).
       */
      verifyAuthmojiTOTP: createAuthEndpoint(
        "/authmoji/verify-totp",
        {
          method: "POST",
          body: emojiVerificationBodySchema,
          metadata: {
            openapi: {
              summary: "Verify Authmoji TOTP",
              description: "Verify a time-based emoji TOTP sequence.",
            },
          },
        },
        async (ctx) => {
          if (totpDisabled) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_NOT_CONFIGURED
            );
          }

          const { session, isSignIn, complete, beginAttempt } =
            await resolveAuthmojiContext(ctx, trustDeviceMaxAge);
          const user = session.user;

          const record = await findAuthmojiRecord(ctx, user.id);
          if (!record || (isSignIn && !record.verified)) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.TOTP_NOT_ENABLED
            );
          }

          if (isSignIn) {
            await assertAuthmojiNotLocked(
              ctx,
              tableName,
              record,
              options?.accountLockout
            );
          }

          const attempt = isSignIn
            ? await beginAttempt(totpAllowedAttempts)
            : null;

          let verification: Awaited<ReturnType<typeof verifyEmojiTOTP>>;
          try {
            const secret = await symmetricDecrypt({
              key: getEncryptionKey(ctx),
              data: record.secret,
            });
            const submittedInput = ctx.body.emojis ?? ctx.body.code ?? "";
            verification = await verifyEmojiTOTP(secret, submittedInput, {
              emojis: emojiPool,
              length: totpLength,
              period: totpPeriod,
              window: totpWindow,
              algorithm: totpAlgorithm,
            });
          } catch (error) {
            await attempt?.restore();
            throw error;
          }

          const isReplayed =
            totpPreventReplay &&
            verification.valid &&
            verification.counter !== null &&
            typeof record.lastTotpCounter === "number" &&
            verification.counter <= record.lastTotpCounter;

          if (!verification.valid || isReplayed) {
            await attempt?.recordFailure();
            if (isSignIn) {
              await recordAuthmojiFailure(
                ctx,
                tableName,
                record,
                options?.accountLockout
              );
            }
            throw APIError.from(
              "UNAUTHORIZED",
              AUTHMOJI_ERROR_CODES.INVALID_CODE
            );
          }

          if (isSignIn) {
            await resetAuthmojiFailures(
              ctx,
              tableName,
              record,
              options?.accountLockout
            );
          }

          const recordUpdates: Partial<AuthmojiRecord> = {};
          if (verification.counter !== null) {
            recordUpdates.lastTotpCounter = verification.counter;
          }
          if (!record.verified) {
            recordUpdates.verified = true;
          }
          if (Object.keys(recordUpdates).length > 0) {
            await ctx.context.adapter.update({
              model: tableName,
              where: [{ field: "id", value: record.id }],
              update: recordUpdates,
            });
          }

          if (!record.verified && !user.authmojiEnabled && session.session) {
            const updatedUser =
              await ctx.context.internalAdapter.updateUser<UserWithAuthmoji>(
                user.id,
                { authmojiEnabled: true }
              );
            const newSession = await rotateSessionWithUser(
              ctx,
              session.session,
              updatedUser
            );
            return ctx.json({
              token: newSession.token,
              user: parseUserOutput(ctx.context.options, updatedUser),
            });
          }

          const completed = await complete({
            trustDevice: ctx.body.trustDevice,
          });
          return ctx.json(completed);
        }
      ),

      /**
       * POST `/authmoji/generate-backup-codes`
       *
       * Replaces the user's recovery backup codes and returns the plaintext codes once.
       */
      generateAuthmojiBackupCodes: createAuthEndpoint(
        "/authmoji/generate-backup-codes",
        {
          method: "POST",
          body: passwordOnlyBodySchema,
          use: [sessionMiddleware],
          metadata: {
            openapi: {
              summary: "Generate Authmoji backup codes",
              description:
                "Generate a fresh set of recovery backup codes for Authmoji 2FA.",
            },
          },
        },
        async (ctx) => {
          const session =
            (await getAuthoritativeSessionFromCtx(ctx)) ?? ctx.context.session;
          if (!session) {
            throw APIError.from(
              "UNAUTHORIZED",
              AUTHMOJI_ERROR_CODES.UNAUTHORIZED
            );
          }

          const user = session.user as UserWithAuthmoji;
          if (!user.authmojiEnabled) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.AUTHMOJI_NOT_ENABLED
            );
          }

          await assertValidPasswordIfRequired(
            ctx,
            user.id,
            ctx.body.password,
            allowPasswordless
          );

          const record = await findAuthmojiRecord(ctx, user.id);
          if (!record) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.BACKUP_CODES_NOT_ENABLED
            );
          }

          const generated = await generateBackupCodes(
            getEncryptionKey(ctx),
            backupCodeOptions,
            emojiPool
          );

          await ctx.context.adapter.update({
            model: tableName,
            where: [{ field: "id", value: record.id }],
            update: { backupCodes: generated.encryptedBackupCodes },
          });

          return ctx.json({
            status: true,
            backupCodes: generated.backupCodes,
          });
        }
      ),

      /**
       * POST `/authmoji/verify-backup-code`
       *
       * Verifies and consumes a single-use recovery backup code.
       */
      verifyAuthmojiBackupCode: createAuthEndpoint(
        "/authmoji/verify-backup-code",
        {
          method: "POST",
          body: z.object({
            code: z
              .string()
              .min(1)
              .meta({ description: "Single-use recovery backup code" }),
            disableSession: z.boolean().optional().meta({
              description:
                "If true, verifies the backup code without creating a session cookie.",
            }),
            trustDevice: z.boolean().optional().meta({
              description: "If true, sets a trusted-device cookie.",
            }),
          }),
          metadata: {
            openapi: {
              summary: "Verify Authmoji backup code",
              description:
                "Verify and consume a single-use backup code to complete Authmoji 2FA.",
            },
          },
        },
        async (ctx) => {
          const { session, isSignIn, complete, beginAttempt } =
            await resolveAuthmojiContext(ctx, trustDeviceMaxAge);
          const record = await findAuthmojiRecord(ctx, session.user.id);
          if (!record) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.BACKUP_CODES_NOT_ENABLED
            );
          }

          if (isSignIn) {
            await assertAuthmojiNotLocked(
              ctx,
              tableName,
              record,
              options?.accountLockout
            );
          }

          const attempt = isSignIn
            ? await beginAttempt(totpAllowedAttempts)
            : null;

          let verification: Awaited<
            ReturnType<typeof verifyAndConsumeBackupCode>
          >;
          try {
            verification = await verifyAndConsumeBackupCode({
              storedBackupCodes: record.backupCodes,
              submittedCode: ctx.body.code,
              key: getEncryptionKey(ctx),
              options: backupCodeOptions,
              emojiPool,
            });
          } catch (error) {
            await attempt?.restore();
            throw error;
          }

          if (!verification.valid || !verification.remaining) {
            await attempt?.recordFailure();
            if (isSignIn) {
              await recordAuthmojiFailure(
                ctx,
                tableName,
                record,
                options?.accountLockout
              );
            }
            throw APIError.from(
              "UNAUTHORIZED",
              AUTHMOJI_ERROR_CODES.INVALID_BACKUP_CODE
            );
          }

          const updatedEncrypted = await encodeBackupCodes(
            verification.remaining,
            getEncryptionKey(ctx),
            backupCodeOptions
          );

          // Use optimistic concurrency check when adapter supports incrementOne.
          if (typeof ctx.context.adapter.incrementOne === "function") {
            const swapped = await ctx.context.adapter.incrementOne({
              model: tableName,
              where: [
                { field: "id", value: record.id },
                { field: "backupCodes", value: record.backupCodes },
              ],
              increment: {},
              set: { backupCodes: updatedEncrypted },
            });
            if (!swapped) {
              throw APIError.fromStatus("CONFLICT", {
                message: "Failed to verify backup code. Please try again.",
              });
            }
          } else {
            await ctx.context.adapter.update({
              model: tableName,
              where: [{ field: "id", value: record.id }],
              update: { backupCodes: updatedEncrypted },
            });
          }

          if (isSignIn) {
            await resetAuthmojiFailures(
              ctx,
              tableName,
              record,
              options?.accountLockout
            );
          }

          const completed = await complete({
            trustDevice: ctx.body.trustDevice,
            disableSession: ctx.body.disableSession,
          });
          return ctx.json(completed);
        }
      ),

      /**
       * Server-only helper `auth.api.viewAuthmojiBackupCodes`
       *
       * Returns decrypted backup codes for a user from trusted server code.
       * Not exposed over HTTP.
       */
      viewAuthmojiBackupCodes: createAuthEndpoint.serverOnly(
        {
          method: "POST",
          body: z.object({
            userId: z.coerce
              .string()
              .meta({ description: "User ID to view backup codes for" }),
          }),
        },
        async (ctx) => {
          const record = await findAuthmojiRecord(ctx, ctx.body.userId);
          if (!record) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.BACKUP_CODES_NOT_ENABLED
            );
          }

          const decrypted = await decodeBackupCodes(
            record.backupCodes,
            getEncryptionKey(ctx),
            backupCodeOptions
          );
          if (!decrypted) {
            throw APIError.from(
              "BAD_REQUEST",
              AUTHMOJI_ERROR_CODES.INVALID_BACKUP_CODE
            );
          }

          return ctx.json({
            status: true,
            backupCodes: decrypted,
          });
        }
      ),
    },
    options,
    hooks: {
      after: [
        {
          matcher(context) {
            return signInPaths.has(context.path ?? "");
          },
          handler: createAuthMiddleware(async (ctx) => {
            const data = ctx.context.newSession;
            const user = data?.user as UserWithAuthmoji | undefined;
            if (!data || !user?.authmojiEnabled) {
              return;
            }

            const { requiresAuthmoji, trustDeviceCookie } =
              await getSignInAuthmojiState(ctx);
            const trustCookieAttrs = ctx.context.createAuthCookie(
              AUTHMOJI_TRUST_DEVICE_COOKIE_NAME,
              { maxAge: trustDeviceMaxAge }
            );

            // Trusted device hit: rotate the trust token and allow sign-in through.
            if (!requiresAuthmoji && trustDeviceCookie) {
              const trustIdentifier = trustDeviceCookie.split("!")[1];
              if (trustIdentifier) {
                await ctx.context.internalAdapter
                  .deleteVerificationByIdentifier(trustIdentifier)
                  .catch(() => {});
              }
              await issueTrustDeviceCookie(ctx, user.id, trustDeviceMaxAge);
              return;
            }

            if (trustDeviceCookie) {
              expireCookie(ctx, trustCookieAttrs);
            }

            // Revoke the temporary session created by primary sign-in until Authmoji is verified.
            deleteSessionCookie(ctx, true);
            await ctx.context.internalAdapter.deleteSession(data.session.token);
            ctx.context.setNewSession(null);

            const challengeCookie = ctx.context.createAuthCookie(
              AUTHMOJI_COOKIE_NAME,
              { maxAge: authmojiCookieMaxAge }
            );
            const identifier = `authmoji-${generateRandomString(20)}`;
            const expiresAt = new Date(
              Date.now() + authmojiCookieMaxAge * 1000
            );

            await ctx.context.internalAdapter.createVerificationValue({
              value: user.id,
              identifier,
              expiresAt,
            });
            await ctx.context.internalAdapter.createVerificationValue({
              value: "0",
              identifier: `authmoji-attempts-${identifier}`,
              expiresAt,
            });
            await ctx.setSignedCookie(
              challengeCookie.name,
              identifier,
              ctx.context.secret,
              challengeCookie.attributes
            );

            const methods: AuthmojiMethod[] = [];
            if (!totpDisabled) {
              const record = await findAuthmojiRecord(ctx, user.id);
              if (record?.verified) {
                methods.push("totp");
              }
            }
            if (options?.otpOptions?.sendOTP) {
              methods.push("otp");
            }

            return ctx.json({
              twoFactorRedirect: true,
              authmojiRedirect: true,
              twoFactorMethods: methods,
              methods,
            });
          }),
        },
      ],
    },
    schema: mergeSchema(authmojiSchema, {
      ...options?.schema,
      authmoji: {
        ...options?.schema?.authmoji,
        ...(options?.authmojiTable ? { modelName: options.authmojiTable } : {}),
      },
    }),
    rateLimit: [
      {
        pathMatcher(path) {
          return path.startsWith("/authmoji/");
        },
        window: 10,
        max: 5,
      },
    ],
    $ERROR_CODES: AUTHMOJI_ERROR_CODES,
  } satisfies BetterAuthPlugin;
};
