# `@authmoji/better-auth`

Self-hosted emoji two-factor authentication (**OTP** and **TOTP**) plugin for [Better Auth](https://better-auth.com).

Instead of typing 6-digit numeric codes, users verify sign-ins by tapping or entering short, memorable emoji sequences — running completely inside your own infrastructure with Better Auth's database, sessions, and security primitives.

## Features

- **Emoji OTP**: Generates cryptographically random emoji sequences, delivers the answer via your own SMS/email/push callback (`sendOTP`), and returns a shuffled emoji tap-grid (`choices`) without exposing the answer.
- **Emoji TOTP**: Web Crypto RFC 6238-style time-based emoji codes (`authmoji://totp/...` URIs), clock-skew window verification, deterministic tap-grid choices (resistant to set-intersection leaks), and counter-based replay protection.
- **Recovery Backup Codes**: Single-use alphanumeric or emoji recovery codes stored encrypted at rest.
- **Trusted Devices & Account Lockout**: Rotating HMAC-signed trusted-device cookies, per-challenge attempt limits, account-level lockout, and rate limiting.
- **Universal Runtime**: Zero Node-only dependencies — works in Node.js, Bun, Deno, Cloudflare Workers, Vercel Functions, and browsers.

## Installation

```sh
npm install @authmoji/better-auth better-auth
# or
bun add @authmoji/better-auth better-auth
```

## Quick Start

### 1. Server Setup (`auth.ts`)

```ts
import { authmoji } from "@authmoji/better-auth";
import { betterAuth } from "better-auth";

export const auth = betterAuth({
  appName: "My App",
  database: /* your database adapter */,
  emailAndPassword: { enabled: true },
  plugins: [
    authmoji({
      issuer: "My App",
      otpOptions: {
        // Deliver emoji OTP codes via SMS, email, push, Slack, etc.
        sendOTP: async ({ user, code, emojis }) => {
          await sendSMS(
            user.phone,
            `${code} is your Authmoji.\n\n@myapp.com #${code}`
          );
        },
      },
      totpOptions: {
        length: 3, // 3 emojis from Emojibase (~32.7 bits of entropy, > 6-digit numeric TOTP)
        choiceCount: 8, // 8-tile deterministic tap grid (set 0 to disable)
        period: 30,
      },
      // Optional: restrict to specific Emojibase groups or pass a custom dataset
      // emojiGroups: ["smileys-emotion", "animals-nature", "food-drink"],
    }),
  ],
});
```

### 2. Migrate Schema

Run the Better Auth CLI to add `user.authmojiEnabled` and the `authmoji` table to your database:

```sh
npx auth@latest migrate
# or with Drizzle / Prisma:
npx auth@latest generate
```

### 3. Client Setup (`auth-client.ts`)

```ts
import { authmojiClient } from "@authmoji/better-auth/client";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [
    authmojiClient({
      onTwoFactorRedirect({ methods }) {
        // Redirect to your Authmoji verification screen
        window.location.href = `/verify-authmoji?methods=${methods.join(",")}`;
      },
    }),
  ],
});
```

## Usage

### OTP Flow

```ts
// 1. Enable OTP for the signed-in user
await authClient.authmoji.enable({
  password: userPassword,
  method: "otp",
});

// 2. On sign-in, Better Auth intercepts the session and triggers onTwoFactorRedirect.
//    Request an emoji OTP challenge to render the tap grid:
const { data } = await authClient.authmoji.sendOtp();
// data => { status: true, choices: ["🦊", "🚀", "🍕", ...], length: 3, expiresAt: "..." }

// 3. Submit the emojis the user tapped (or autofilled as a string):
await authClient.authmoji.verifyOtp({
  emojis: ["😍", "🤩", "🍣"], // or code: "😍🤩🍣"
  trustDevice: true,
});
```

### TOTP Flow

```ts
// 1. Enroll TOTP — returns Base32 secret, authmoji://totp/... URI, and backup codes
const { data } = await authClient.authmoji.enable({
  password: userPassword,
  method: "totp",
});
// data => { method: "totp", secret, totpURI, backupCodes, period: 30, length: 3 }

// 2. Confirm setup by verifying the current TOTP emoji sequence
await authClient.authmoji.verifyTotp({
  emojis: selectedEmojis, // or code: "😍🤩🍣"
});

// 3. During sign-in, optionally fetch the deterministic tap grid for the current time step:
const challenge = await authClient.authmoji.getTotpChallenge();
// challenge.data => { choices: [...], length: 3, period: 30, expiresAt: "..." }

// 4. Verify the TOTP sequence to complete sign-in
await authClient.authmoji.verifyTotp({
  emojis: selectedEmojis,
  trustDevice: true,
});
```

### Backup Codes & Management

```ts
// Inspect enrollment status
const { data: status } = await authClient.authmoji.status();

// Verify a recovery backup code during sign-in
await authClient.authmoji.verifyBackupCode({ code: "abcde-12345" });

// Rotate backup codes
await authClient.authmoji.generateBackupCodes({ password: userPassword });

// Re-fetch TOTP URI
await authClient.authmoji.getTotpUri({ password: userPassword });

// Disable Authmoji 2FA
await authClient.authmoji.disable({ password: userPassword });
```

## Standalone Utilities

`@authmoji/better-auth` exports zero-dependency subpaths for authenticators, CLIs, and UI components:

- `@authmoji/better-auth/totp`: `generateTOTPSecret`, `generateEmojiTOTP`, `generateEmojiTOTPChoices`, `verifyEmojiTOTP`, `createAuthmojiTOTPURI`, `parseAuthmojiTOTPURI`, `encodeBase32`, `decodeBase32`
- `@authmoji/better-auth/emojis`: `getDefaultEmojis`, `getEmojisFromDataset`, `resolveEmojiPool`, `generateEmojiChallenge`, `parseEmojiSequence`, `extractEmojisFromText`, `formatEmojiSequence`, `normalizeEmoji` (backed by [Emojibase](https://emojibase.dev/))

```ts
import {
  generateEmojiTOTP,
  parseAuthmojiTOTPURI,
} from "@authmoji/better-auth/totp";

const parsed = parseAuthmojiTOTPURI(totpURI);
const { emojis, code, expiresAt } = await generateEmojiTOTP(parsed.secret, {
  period: parsed.period,
  length: parsed.length,
  algorithm: parsed.algorithm,
});
```

## Endpoints Reference

| Endpoint                          | Method | Client Method                               | Server Method                            |
| --------------------------------- | ------ | ------------------------------------------- | ---------------------------------------- |
| `/authmoji/enable`                | `POST` | `authClient.authmoji.enable()`              | `auth.api.enableAuthmoji()`              |
| `/authmoji/disable`               | `POST` | `authClient.authmoji.disable()`             | `auth.api.disableAuthmoji()`             |
| `/authmoji/status`                | `GET`  | `authClient.authmoji.status()`              | `auth.api.getAuthmojiStatus()`           |
| `/authmoji/send-otp`              | `POST` | `authClient.authmoji.sendOtp()`             | `auth.api.sendAuthmojiOTP()`             |
| `/authmoji/verify-otp`            | `POST` | `authClient.authmoji.verifyOtp()`           | `auth.api.verifyAuthmojiOTP()`           |
| `/authmoji/get-totp-uri`          | `POST` | `authClient.authmoji.getTotpUri()`          | `auth.api.getAuthmojiTOTPURI()`          |
| `/authmoji/get-totp-challenge`    | `POST` | `authClient.authmoji.getTotpChallenge()`    | `auth.api.getAuthmojiTOTPChallenge()`    |
| `/authmoji/verify-totp`           | `POST` | `authClient.authmoji.verifyTotp()`          | `auth.api.verifyAuthmojiTOTP()`          |
| `/authmoji/generate-backup-codes` | `POST` | `authClient.authmoji.generateBackupCodes()` | `auth.api.generateAuthmojiBackupCodes()` |
| `/authmoji/verify-backup-code`    | `POST` | `authClient.authmoji.verifyBackupCode()`    | `auth.api.verifyAuthmojiBackupCode()`    |
| _(server-only)_                   | —      | —                                           | `auth.api.generateAuthmojiTOTP()`        |
| _(server-only)_                   | —      | —                                           | `auth.api.viewAuthmojiBackupCodes()`     |

## License

MIT
