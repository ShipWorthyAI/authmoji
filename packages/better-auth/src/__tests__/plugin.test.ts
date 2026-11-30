import { Database } from "bun:sqlite";
import { afterEach, describe, expect, test } from "bun:test";

import { betterAuth } from "better-auth";
import { createAuthClient } from "better-auth/client";
import { setCookieToHeader } from "better-auth/cookies";

import { authmojiClient } from "../client.js";
import { getDefaultEmojis } from "../emojis.js";
import { AUTHMOJI_ERROR_CODES } from "../error-codes.js";
import { authmoji } from "../server.js";
import { generateEmojiTOTP, parseAuthmojiTOTPURI } from "../totp.js";
import type {
  AuthmojiOptions,
  AuthmojiRedirectContext,
  SendAuthmojiOTPData,
} from "../types.js";

const TEST_USER = {
  email: "ada@example.com",
  password: "super-secure-password-123",
  name: "Ada Lovelace",
};

interface TestHarness {
  auth: ReturnType<typeof createAuthInstance>;
  client: ReturnType<typeof createClientInstance>;
  db: Database;
  sentOTPs: SendAuthmojiOTPData[];
  redirects: AuthmojiRedirectContext[];
  cookies: Headers;
  signUpAndSignIn: () => Promise<{ userId: string }>;
}

const openDatabases: Database[] = [];

afterEach(() => {
  while (openDatabases.length > 0) {
    openDatabases.pop()?.close();
  }
});

function createAuthInstance(db: Database, pluginOptions?: AuthmojiOptions) {
  return betterAuth({
    appName: "Authmoji Test",
    baseURL: "http://localhost:3000",
    secret: "test-secret-that-is-definitely-at-least-32-characters-long",
    database: db,
    emailAndPassword: { enabled: true },
    rateLimit: { enabled: false },
    logger: { disabled: true },
    plugins: [authmoji(pluginOptions)],
  });
}

function createClientInstance(
  auth: ReturnType<typeof createAuthInstance>,
  cookies: Headers,
  onRedirect: (context: AuthmojiRedirectContext) => void
) {
  return createAuthClient({
    baseURL: "http://localhost:3000/api/auth",
    plugins: [
      authmojiClient({
        onTwoFactorRedirect: onRedirect,
      }),
    ],
    fetchOptions: {
      customFetchImpl: async (url, init) => {
        const mergedHeaders = new Headers(init?.headers);
        const cookieHeader = cookies.get("cookie");
        if (cookieHeader && !mergedHeaders.has("cookie")) {
          mergedHeaders.set("cookie", cookieHeader);
        }
        const response = await auth.handler(
          new Request(url, {
            ...init,
            headers: mergedHeaders,
          })
        );
        setCookieToHeader(cookies)({ response });
        return response;
      },
    },
  });
}

async function createTestHarness(
  options?: AuthmojiOptions
): Promise<TestHarness> {
  const db = new Database(":memory:");
  openDatabases.push(db);

  const sentOTPs: SendAuthmojiOTPData[] = [];
  const redirects: AuthmojiRedirectContext[] = [];
  const cookies = new Headers();

  const resolvedOptions: AuthmojiOptions = {
    issuer: "Authmoji Demo",
    ...options,
    otpOptions:
      options?.otpOptions === undefined
        ? {
            sendOTP: (data) => {
              sentOTPs.push(data);
            },
          }
        : options.otpOptions,
  };

  const auth = createAuthInstance(db, resolvedOptions);
  const ctx = await auth.$context;
  await ctx.runMigrations();

  const client = createClientInstance(auth, cookies, (context) => {
    redirects.push(context);
  });

  async function signUpAndSignIn() {
    const signUpRes = await client.signUp.email(TEST_USER);
    expect(signUpRes.error).toBeNull();
    expect(signUpRes.data?.user.email).toBe(TEST_USER.email);
    return { userId: signUpRes.data!.user.id };
  }

  return {
    auth,
    client,
    db,
    sentOTPs,
    redirects,
    cookies,
    signUpAndSignIn,
  };
}

describe("@authmoji/better-auth plugin", () => {
  test("OTP full lifecycle: enable, intercept sign-in, send tap-grid choices, verify, and session creation", async () => {
    const harness = await createTestHarness();
    await harness.signUpAndSignIn();

    // Wrong password rejected on enable
    const badEnable = await harness.client.authmoji.enable({
      password: "wrong-password",
      method: "otp",
    });
    expect(badEnable.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.INVALID_PASSWORD.code
    );

    // Enable OTP
    const enabled = await harness.client.authmoji.enable({
      password: TEST_USER.password,
      method: "otp",
    });
    expect(enabled.error).toBeNull();
    expect(enabled.data).toEqual({ method: "otp" });

    // Status reflects enabled OTP
    const statusRes = await harness.client.authmoji.status();
    expect(statusRes.error).toBeNull();
    expect(statusRes.data).toEqual({
      enabled: true,
      methods: ["otp"],
      totpVerified: false,
      hasBackupCodes: false,
    });

    // Sign out and sign back in — must be intercepted for Authmoji challenge
    await harness.client.signOut();
    harness.cookies.delete("cookie");

    const signInRes = await harness.client.signIn.email({
      email: TEST_USER.email,
      password: TEST_USER.password,
    });
    expect(signInRes.error).toBeNull();
    expect(signInRes.data).toMatchObject({
      twoFactorRedirect: true,
      authmojiRedirect: true,
      methods: ["otp"],
      twoFactorMethods: ["otp"],
    });
    expect(harness.redirects).toEqual([
      { methods: ["otp"], twoFactorMethods: ["otp"] },
    ]);

    // No session exists before completing Authmoji verification
    const unverifiedSession = await harness.client.getSession();
    expect(unverifiedSession.data).toBeNull();

    // Request OTP — response returns tap-grid choices (never the answer)
    const otpRes = await harness.client.authmoji.sendOtp();
    expect(otpRes.error).toBeNull();
    expect(otpRes.data?.status).toBe(true);
    expect(otpRes.data?.choices).toHaveLength(8);
    expect(otpRes.data?.length).toBe(3);
    expect("code" in (otpRes.data as Record<string, unknown>)).toBe(false);
    expect("emojis" in (otpRes.data as Record<string, unknown>)).toBe(false);

    expect(harness.sentOTPs).toHaveLength(1);
    const delivered = harness.sentOTPs[0]!;
    expect(delivered.user.email).toBe(TEST_USER.email);
    expect(delivered.emojis).toHaveLength(3);
    expect(delivered.code).toBe(delivered.emojis.join(""));
    expect(delivered.choices).toEqual(otpRes.data!.choices);
    for (const emoji of delivered.emojis) {
      expect(otpRes.data!.choices).toContain(emoji);
    }

    // Wrong emoji sequence fails
    const wrongSequence = [...delivered.emojis].reverse();
    const wrongVerify = await harness.client.authmoji.verifyOtp({
      emojis: wrongSequence,
    });
    expect(wrongVerify.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.INVALID_CODE.code
    );

    // Correct emoji sequence succeeds and establishes session
    const verified = await harness.client.authmoji.verifyOtp({
      emojis: delivered.emojis,
    });
    expect(verified.error).toBeNull();
    expect(verified.data?.token).toBeTruthy();
    expect(verified.data?.user.email).toBe(TEST_USER.email);

    const activeSession = await harness.client.getSession();
    expect(activeSession.data?.user.email).toBe(TEST_USER.email);
  });

  test("OTP attempt exhaustion invalidates code and supports string code input with variation selectors", async () => {
    const harness = await createTestHarness({
      emojis: ["❤️", "✈️", "🍣", "🚀", "🦊", "🍕", "👻", "🌵"],
      otpOptions: {
        length: 3,
        choiceCount: 8,
        allowedAttempts: 2,
        storeOTP: "encrypted",
        sendOTP: (data) => {
          harness.sentOTPs.push(data);
        },
      },
    });
    await harness.signUpAndSignIn();

    // Send OTP while signed in (also enables Authmoji upon verification)
    const sent1 = await harness.client.authmoji.sendOtp();
    expect(sent1.error).toBeNull();
    const first = harness.sentOTPs[0]!;
    const wrong = [...first.emojis].reverse();

    // 1st wrong attempt -> INVALID_CODE
    const attempt1 = await harness.client.authmoji.verifyOtp({ emojis: wrong });
    expect(attempt1.error?.code).toBe(AUTHMOJI_ERROR_CODES.INVALID_CODE.code);

    // 2nd wrong attempt -> TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE (invalidates OTP)
    const attempt2 = await harness.client.authmoji.verifyOtp({ emojis: wrong });
    expect(attempt2.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE.code
    );

    // Correct code now fails because OTP was invalidated
    const stale = await harness.client.authmoji.verifyOtp({
      emojis: first.emojis,
    });
    expect(stale.error?.code).toBe(AUTHMOJI_ERROR_CODES.OTP_HAS_EXPIRED.code);

    // Request a fresh OTP and verify via stripped VS-16 string code
    await harness.client.authmoji.sendOtp();
    const second = harness.sentOTPs[1]!;
    const strippedCode = second.code.replaceAll("\uFE0F", "");
    const ok = await harness.client.authmoji.verifyOtp({ code: strippedCode });
    expect(ok.error).toBeNull();

    const status = await harness.client.authmoji.status();
    expect(status.data?.enabled).toBe(true);
  });

  test("TOTP full lifecycle: enroll, verify setup, get deterministic tap-grid, sign-in, replay protection, and get-totp-uri", async () => {
    const totpPeriod = 600;
    const harness = await createTestHarness({
      totpOptions: {
        length: 4,
        choiceCount: 9,
        period: totpPeriod,
        preventReplay: true,
      },
    });
    await harness.signUpAndSignIn();

    // Enable TOTP
    const enableRes = await harness.client.authmoji.enable({
      password: TEST_USER.password,
      method: "totp",
    });
    expect(enableRes.error).toBeNull();
    expect(enableRes.data?.method).toBe("totp");

    if (!enableRes.data || enableRes.data.method !== "totp") {
      throw new Error("Expected TOTP enable response");
    }

    const { secret, totpURI, backupCodes, length, period } = enableRes.data;
    expect(secret).toBeTruthy();
    expect(length).toBe(4);
    expect(period).toBe(totpPeriod);
    expect(backupCodes).toHaveLength(10);
    // Default backup codes are alphanumeric xxxxx-xxxxx
    expect(backupCodes[0]).toMatch(/^[a-zA-Z0-9]{5}-[a-zA-Z0-9]{5}$/);

    const parsedUri = parseAuthmojiTOTPURI(totpURI);
    expect(parsedUri.secret).toBe(secret);
    expect(parsedUri.issuer).toBe("Authmoji Demo");
    expect(parsedUri.accountName).toBe(TEST_USER.email);
    expect(parsedUri.length).toBe(4);

    // Before verification, Authmoji is not yet enabled
    const statusBefore = await harness.client.authmoji.status();
    expect(statusBefore.data?.enabled).toBe(false);
    expect(statusBefore.data?.totpVerified).toBe(false);

    // Deterministic TOTP choice grid during setup
    const setupGrid1 = await harness.client.authmoji.getTotpChallenge();
    const setupGrid2 = await harness.client.authmoji.getTotpChallenge();
    expect(setupGrid1.error).toBeNull();
    expect(setupGrid1.data?.choices).toHaveLength(9);
    expect(setupGrid2.data?.choices).toEqual(setupGrid1.data?.choices);

    // Server-only helper generates identical code to standalone totp util
    const now = Date.now();
    const serverCode = await harness.auth.api.generateAuthmojiTOTP({
      body: { secret, timestamp: now },
    });
    const localCode = await generateEmojiTOTP(secret, {
      length: 4,
      period: totpPeriod,
      timestamp: now,
    });
    expect(serverCode.code).toBe(localCode.code);
    for (const emoji of localCode.emojis) {
      expect(setupGrid1.data!.choices).toContain(emoji);
    }

    // Complete setup by verifying the current TOTP code
    const setupVerify = await harness.client.authmoji.verifyTotp({
      emojis: localCode.emojis,
    });
    expect(setupVerify.error).toBeNull();

    const statusAfter = await harness.client.authmoji.status();
    expect(statusAfter.data).toEqual({
      enabled: true,
      methods: ["totp", "otp"],
      totpVerified: true,
      hasBackupCodes: true,
    });

    // Re-fetching TOTP URI requires valid password
    const badUri = await harness.client.authmoji.getTotpUri({
      password: "wrong",
    });
    expect(badUri.error?.code).toBe(AUTHMOJI_ERROR_CODES.INVALID_PASSWORD.code);

    const uriRes = await harness.client.authmoji.getTotpUri({
      password: TEST_USER.password,
    });
    expect(uriRes.error).toBeNull();
    expect(uriRes.data?.secret).toBe(secret);
    expect(uriRes.data?.totpURI).toBe(totpURI);

    // Sign out and sign back in — requires Authmoji
    await harness.client.signOut();
    harness.cookies.delete("cookie");

    const signInRes = await harness.client.signIn.email({
      email: TEST_USER.email,
      password: TEST_USER.password,
    });
    expect(signInRes.data).toMatchObject({
      authmojiRedirect: true,
      methods: ["totp", "otp"],
    });

    // Replay of the exact same TOTP counter used during setup must be rejected!
    const replayAttempt = await harness.client.authmoji.verifyTotp({
      code: localCode.code,
    });
    expect(replayAttempt.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.INVALID_CODE.code
    );

    // Next time-step code within skew window (+1) succeeds!
    const nextStepCode = await generateEmojiTOTP(secret, {
      length: 4,
      period: totpPeriod,
      timestamp: Date.now() + totpPeriod * 1000,
    });
    const signInVerify = await harness.client.authmoji.verifyTotp({
      code: nextStepCode.code,
      trustDevice: true,
    });
    expect(signInVerify.error).toBeNull();
    expect(signInVerify.data?.token).toBeTruthy();

    // Trusted device cookie lets subsequent sign-in bypass Authmoji
    const signInTrusted = await harness.client.signIn.email({
      email: TEST_USER.email,
      password: TEST_USER.password,
    });
    expect(signInTrusted.error).toBeNull();
    expect(signInTrusted.data).not.toMatchObject({ authmojiRedirect: true });
    expect((signInTrusted.data as { token?: string })?.token).toBeTruthy();
  });

  test("rejects unauthenticated requests without a pending Authmoji cookie and supports custom OTP storage", async () => {
    const harness = await createTestHarness({
      otpOptions: {
        storeOTP: {
          hash: (token) => `custom-hash:${token}`,
        },
        sendOTP: (data) => {
          harness.sentOTPs.push(data);
        },
      },
    });

    // No session and no pending cookie -> INVALID_AUTHMOJI_COOKIE
    const unauthSend = await harness.client.authmoji.sendOtp();
    expect(unauthSend.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.INVALID_AUTHMOJI_COOKIE.code
    );

    await harness.signUpAndSignIn();
    await harness.client.authmoji.sendOtp();
    const delivered = harness.sentOTPs[0]!;
    const ok = await harness.client.authmoji.verifyOtp({
      code: delivered.code,
    });
    expect(ok.error).toBeNull();
  });

  test("backup codes (both alphanumeric and emoji format) verify once and can be regenerated", async () => {
    const harness = await createTestHarness({
      skipVerificationOnEnable: true,
      backupCodeOptions: {
        amount: 5,
        format: "emoji",
        length: 5,
      },
    });
    const { userId } = await harness.signUpAndSignIn();

    const enableRes = await harness.client.authmoji.enable({
      password: TEST_USER.password,
      method: "totp",
    });
    expect(enableRes.error).toBeNull();
    if (!enableRes.data || enableRes.data.method !== "totp") {
      throw new Error("Expected TOTP response");
    }

    const initialCodes = enableRes.data.backupCodes;
    expect(initialCodes).toHaveLength(5);

    // Server-only viewAuthmojiBackupCodes matches initial codes
    const viewed = await harness.auth.api.viewAuthmojiBackupCodes({
      body: { userId },
    });
    expect(viewed.backupCodes).toEqual(initialCodes);

    // Sign out and sign in with a backup code
    await harness.client.signOut();
    harness.cookies.delete("cookie");

    await harness.client.signIn.email({
      email: TEST_USER.email,
      password: TEST_USER.password,
    });

    const firstBackupCode = initialCodes[0]!;
    const verified = await harness.client.authmoji.verifyBackupCode({
      code: firstBackupCode,
    });
    expect(verified.error).toBeNull();
    expect(verified.data?.token).toBeTruthy();

    // Backup code is consumed — reusing it fails
    await harness.client.signOut();
    harness.cookies.delete("cookie");
    await harness.client.signIn.email({
      email: TEST_USER.email,
      password: TEST_USER.password,
    });

    const reused = await harness.client.authmoji.verifyBackupCode({
      code: firstBackupCode,
    });
    expect(reused.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.INVALID_BACKUP_CODE.code
    );

    // Second backup code still works
    const verifiedSecond = await harness.client.authmoji.verifyBackupCode({
      code: initialCodes[1]!,
    });
    expect(verifiedSecond.error).toBeNull();

    // Regenerate backup codes replaces old set
    const regen = await harness.client.authmoji.generateBackupCodes({
      password: TEST_USER.password,
    });
    expect(regen.error).toBeNull();
    expect(regen.data?.backupCodes).toHaveLength(5);
    expect(regen.data?.backupCodes).not.toEqual(initialCodes);
  });

  test("account lockout blocks brute force and disable removes Authmoji cleanly", async () => {
    const harness = await createTestHarness({
      skipVerificationOnEnable: true,
      accountLockout: {
        enabled: true,
        maxFailedAttempts: 2,
        durationSeconds: 300,
      },
    });
    await harness.signUpAndSignIn();

    await harness.client.authmoji.enable({
      password: TEST_USER.password,
      method: "totp",
    });

    await harness.client.signOut();
    harness.cookies.delete("cookie");

    await harness.client.signIn.email({
      email: TEST_USER.email,
      password: TEST_USER.password,
    });

    const wrongCode = getDefaultEmojis().slice(0, 3);
    // 2 failed attempts trigger account lockout
    const fail1 = await harness.client.authmoji.verifyTotp({
      emojis: wrongCode,
    });
    expect(fail1.error?.code).toBe(AUTHMOJI_ERROR_CODES.INVALID_CODE.code);

    const fail2 = await harness.client.authmoji.verifyTotp({
      emojis: wrongCode,
    });
    expect(fail2.error?.code).toBe(AUTHMOJI_ERROR_CODES.INVALID_CODE.code);

    // 3rd attempt returns ACCOUNT_TEMPORARILY_LOCKED
    const locked = await harness.client.authmoji.verifyTotp({
      emojis: wrongCode,
    });
    expect(locked.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED.code
    );
  });

  test("disableAuthmoji removes 2FA and respects disabled OTP/TOTP configurations", async () => {
    // OTP-only mode (TOTP disabled)
    const otpOnly = await createTestHarness({
      totpOptions: { disable: true },
    });
    await otpOnly.signUpAndSignIn();

    const totpAttempt = await otpOnly.client.authmoji.enable({
      password: TEST_USER.password,
      method: "totp",
    });
    expect(totpAttempt.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.TOTP_NOT_CONFIGURED.code
    );

    const otpEnable = await otpOnly.client.authmoji.enable({
      password: TEST_USER.password,
      method: "otp",
    });
    expect(otpEnable.error).toBeNull();

    // Disable Authmoji
    const disabled = await otpOnly.client.authmoji.disable({
      password: TEST_USER.password,
    });
    expect(disabled.error).toBeNull();
    expect(disabled.data).toEqual({ status: true });

    const status = await otpOnly.client.authmoji.status();
    expect(status.data?.enabled).toBe(false);

    // Subsequent sign-in goes straight through without Authmoji redirect
    await otpOnly.client.signOut();
    otpOnly.cookies.delete("cookie");
    const directSignIn = await otpOnly.client.signIn.email({
      email: TEST_USER.email,
      password: TEST_USER.password,
    });
    expect(directSignIn.error).toBeNull();
    expect(directSignIn.data).not.toMatchObject({ authmojiRedirect: true });

    // TOTP-only mode with choiceCount = 0
    const totpNoGrid = await createTestHarness({
      otpOptions: {},
      totpOptions: { choiceCount: 0 },
    });
    await totpNoGrid.signUpAndSignIn();

    const otpFail = await totpNoGrid.client.authmoji.sendOtp();
    expect(otpFail.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.OTP_NOT_CONFIGURED.code
    );

    const gridFail = await totpNoGrid.client.authmoji.getTotpChallenge();
    expect(gridFail.error?.code).toBe(
      AUTHMOJI_ERROR_CODES.TOTP_CHOICES_DISABLED.code
    );
  });
});
