import {
  constantTimeEqual,
  generateRandomString,
  symmetricDecrypt,
  symmetricEncrypt,
} from "better-auth/crypto";
import type { SecretConfig } from "better-auth/crypto";

import {
  canonicalizeEmojiSequence,
  generateEmojiChallenge,
  getDefaultEmojis,
  parseEmojiSequence,
} from "./emojis.js";
import type { AuthmojiBackupCodeOptions } from "./types.js";

const TEXT_ENCODER = new TextEncoder();

function generateDefaultBackupCodes(
  options: AuthmojiBackupCodeOptions | undefined,
  emojiPool: readonly string[]
): string[] {
  const amount = options?.amount ?? 10;
  const format = options?.format ?? "alphanumeric";

  if (format === "emoji") {
    const length = options?.length ?? 6;
    return Array.from({ length: amount }, () => {
      const challenge = generateEmojiChallenge({
        emojis: emojiPool,
        length,
        choiceCount: 0,
      });
      return challenge.code;
    });
  }

  const length = options?.length ?? 10;
  const splitAt = Math.floor(length / 2);
  return Array.from({ length: amount }, () => {
    const raw = generateRandomString(length, "a-z", "0-9", "A-Z");
    return splitAt > 0 ? `${raw.slice(0, splitAt)}-${raw.slice(splitAt)}` : raw;
  });
}

export async function encodeBackupCodes(
  codes: string[],
  key: string | SecretConfig,
  options?: AuthmojiBackupCodeOptions
): Promise<string> {
  const json = JSON.stringify(codes);
  const store = options?.storeBackupCodes ?? "encrypted";

  if (store === "encrypted") {
    return symmetricEncrypt({ data: json, key });
  }
  if (typeof store === "object" && "encrypt" in store) {
    return store.encrypt(json);
  }
  return json;
}

export async function generateBackupCodes(
  key: string | SecretConfig,
  options: AuthmojiBackupCodeOptions | undefined,
  emojiPool: readonly string[] = getDefaultEmojis()
): Promise<{ backupCodes: string[]; encryptedBackupCodes: string }> {
  const backupCodes = options?.customBackupCodesGenerate
    ? options.customBackupCodesGenerate()
    : generateDefaultBackupCodes(options, emojiPool);

  return {
    backupCodes,
    encryptedBackupCodes: await encodeBackupCodes(backupCodes, key, options),
  };
}

export async function decodeBackupCodes(
  stored: string,
  key: string | SecretConfig,
  options?: AuthmojiBackupCodeOptions
): Promise<string[] | null> {
  const store = options?.storeBackupCodes ?? "encrypted";
  let raw: string;

  try {
    if (store === "encrypted") {
      raw = await symmetricDecrypt({ key, data: stored });
    } else if (typeof store === "object" && "decrypt" in store) {
      raw = await store.decrypt(stored);
    } else {
      raw = stored;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return null;
  }
}

function normalizeCodeForFormat(
  code: string,
  format: "alphanumeric" | "emoji",
  emojiPool: readonly string[]
): string | null {
  const trimmed = code.trim();
  if (!trimmed) {
    return null;
  }

  if (format === "emoji") {
    const parsed = parseEmojiSequence(trimmed, emojiPool);
    return parsed ? canonicalizeEmojiSequence(parsed) : null;
  }

  return trimmed;
}

export async function verifyAndConsumeBackupCode(params: {
  storedBackupCodes: string;
  submittedCode: string;
  key: string | SecretConfig;
  options?: AuthmojiBackupCodeOptions;
  emojiPool?: readonly string[];
}): Promise<{ valid: boolean; remaining: string[] | null }> {
  const {
    storedBackupCodes,
    submittedCode,
    key,
    options,
    emojiPool = getDefaultEmojis(),
  } = params;

  const codes = await decodeBackupCodes(storedBackupCodes, key, options);
  if (!codes || codes.length === 0) {
    return { valid: false, remaining: null };
  }

  const format = options?.format ?? "alphanumeric";
  const normalizedSubmitted = normalizeCodeForFormat(
    submittedCode,
    format,
    emojiPool
  );
  if (!normalizedSubmitted) {
    return { valid: false, remaining: null };
  }

  const submittedBytes = TEXT_ENCODER.encode(normalizedSubmitted);
  let matchedIndex = -1;

  for (let i = 0; i < codes.length; i += 1) {
    const normalizedCandidate = normalizeCodeForFormat(
      codes[i]!,
      format,
      emojiPool
    );
    if (!normalizedCandidate) {
      continue;
    }
    const candidateBytes = TEXT_ENCODER.encode(normalizedCandidate);
    if (
      constantTimeEqual(candidateBytes, submittedBytes) &&
      matchedIndex === -1
    ) {
      matchedIndex = i;
    }
  }

  if (matchedIndex === -1) {
    return { valid: false, remaining: null };
  }

  const remaining = codes.filter((_, index) => index !== matchedIndex);
  return { valid: true, remaining };
}
