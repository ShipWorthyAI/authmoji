import type { BetterAuthClientPlugin } from "better-auth/client";

import { AUTHMOJI_ERROR_CODES } from "./error-codes.js";
import type { authmoji } from "./server.js";
import type { AuthmojiClientOptions, AuthmojiMethod } from "./types.js";

function isSafeRedirectUrl(url: string): boolean {
  if (url.startsWith("/") && !url.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

interface RedirectPayload {
  authmojiRedirect?: boolean;
  twoFactorRedirect?: boolean;
  methods?: AuthmojiMethod[];
  twoFactorMethods?: AuthmojiMethod[];
}

/**
 * Better Auth client plugin for Authmoji.
 *
 * Adds typed `authClient.authmoji.*` methods, session reactivity, and automatic
 * handling of Authmoji 2FA sign-in redirects.
 */
export const authmojiClient = (options?: AuthmojiClientOptions) => {
  return {
    id: "authmoji",
    $InferServerPlugin: {} as ReturnType<typeof authmoji>,
    atomListeners: [
      {
        matcher: (path) => path.startsWith("/authmoji/"),
        signal: "$sessionSignal",
      },
    ],
    pathMethods: {
      "/authmoji/enable": "POST",
      "/authmoji/disable": "POST",
      "/authmoji/status": "GET",
      "/authmoji/send-otp": "POST",
      "/authmoji/verify-otp": "POST",
      "/authmoji/get-totp-uri": "POST",
      "/authmoji/get-totp-challenge": "POST",
      "/authmoji/verify-totp": "POST",
      "/authmoji/generate-backup-codes": "POST",
      "/authmoji/verify-backup-code": "POST",
    },
    fetchPlugins: [
      {
        id: "authmoji",
        name: "authmoji",
        hooks: {
          async onSuccess(context) {
            const data = context.data as RedirectPayload | null | undefined;
            if (!data?.authmojiRedirect && !data?.twoFactorRedirect) {
              return;
            }

            const methods = data.methods ?? data.twoFactorMethods ?? [];
            if (options?.onTwoFactorRedirect) {
              await options.onTwoFactorRedirect({
                methods,
                twoFactorMethods: methods,
              });
              return;
            }

            if (
              options?.twoFactorPage &&
              typeof window !== "undefined" &&
              isSafeRedirectUrl(options.twoFactorPage)
            ) {
              window.location.href = options.twoFactorPage;
            }
          },
        },
      },
    ],
    $ERROR_CODES: AUTHMOJI_ERROR_CODES,
  } satisfies BetterAuthClientPlugin;
};

export {
  extractEmojisFromText,
  formatEmojiSequence,
  getDefaultEmojis,
  getEmojisFromDataset,
  normalizeEmoji,
  parseEmojiSequence,
  resolveEmojiPool,
} from "./emojis.js";
export type {
  EmojiDatasetEntry,
  EmojiPoolInput,
  GetEmojisOptions,
} from "./emojis.js";
export { AUTHMOJI_ERROR_CODES } from "./error-codes.js";
export type { AuthmojiErrorCode, AuthmojiErrorEntry } from "./error-codes.js";
export {
  createAuthmojiTOTPURI,
  generateEmojiTOTP,
  generateEmojiTOTPChoices,
  parseAuthmojiTOTPURI,
  verifyEmojiTOTP,
} from "./totp.js";
export type {
  AuthmojiTOTPURIParams,
  EmojiTOTPChoicesOptions,
  EmojiTOTPChoicesResult,
  EmojiTOTPOptions,
  EmojiTOTPResult,
  ParsedAuthmojiTOTPURI,
  TOTPAlgorithm,
  VerifyEmojiTOTPOptions,
  VerifyEmojiTOTPResult,
} from "./totp.js";
export type {
  AuthmojiClientOptions,
  AuthmojiMethod,
  AuthmojiRedirectContext,
} from "./types.js";
