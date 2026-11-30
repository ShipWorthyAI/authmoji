import type { GroupKey } from "emojibase";

import {
  assertValidEmojiPool,
  canonicalizeEmojiSequence,
  type EmojiPoolInput,
  parseEmojiSequence,
  resolveEmojiPool,
} from "./emojis.js";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BASE32_LOOKUP: Record<string, number> = Object.fromEntries(
  [...BASE32_ALPHABET].map((char, index) => [char, index])
);

const TOTP_CODE_DOMAIN = new TextEncoder().encode("authmoji:totp:code:v1:");
const TOTP_CHOICES_DOMAIN = new TextEncoder().encode(
  "authmoji:totp:choices:v1:"
);

export type TOTPAlgorithm = "SHA-1" | "SHA-256" | "SHA-512";

export interface EmojiTOTPOptions {
  /** Emoji alphabet or Emojibase dataset used to derive codes. Defaults to `getDefaultEmojis()`. */
  emojis?: EmojiPoolInput;
  /** Filter default Emojibase dataset by group keys when `emojis` is omitted. */
  groups?: readonly GroupKey[];
  /** Number of emojis per TOTP code. @default 3 */
  length?: number;
  /** Time step duration in seconds. @default 30 */
  period?: number;
  /** HMAC hash algorithm. @default "SHA-256" */
  algorithm?: TOTPAlgorithm;
  /** Unix timestamp in milliseconds. Defaults to `Date.now()`. */
  timestamp?: number;
}

export interface EmojiTOTPChoicesOptions extends EmojiTOTPOptions {
  /** Number of emojis in the shuffled tap grid. @default 8 */
  choiceCount?: number;
}

export interface VerifyEmojiTOTPOptions extends EmojiTOTPOptions {
  /**
   * Number of time steps to allow before and after the current step
   * to tolerate clock drift.
   * @default 1
   */
  window?: number;
}

export interface EmojiTOTPResult {
  /** Ordered emoji sequence for the current time step. */
  emojis: string[];
  /** Concatenated emoji code string (e.g. `"😍🤩🍣"`). */
  code: string;
  /** Current TOTP time counter (`Math.floor(timestamp / (period * 1000))`). */
  counter: number;
  /** Time step period in seconds. */
  period: number;
  /** Unix timestamp (ms) when this TOTP step expires. */
  expiresAt: number;
}

export interface EmojiTOTPChoicesResult {
  /**
   * Deterministically shuffled emoji grid for the current time step.
   * Repeated calls within the same step return the exact same order.
   */
  choices: string[];
  /** Expected number of emojis the user must select. */
  length: number;
  /** Current TOTP time counter. */
  counter: number;
  /** Time step period in seconds. */
  period: number;
  /** Unix timestamp (ms) when this TOTP step expires. */
  expiresAt: number;
}

export interface VerifyEmojiTOTPResult {
  /** Whether the submitted emoji sequence matched within the allowed window. */
  valid: boolean;
  /** Matched step delta relative to the current counter (e.g. `-1`, `0`, `1`), or `null`. */
  delta: number | null;
  /** Matched absolute counter value (useful for replay protection), or `null`. */
  counter: number | null;
}

export interface AuthmojiTOTPURIParams {
  /** Base32-encoded TOTP secret. */
  secret: string;
  /** Issuer / application name. */
  issuer: string;
  /** User account identifier (typically email or username). */
  accountName: string;
  /** Time step in seconds. @default 30 */
  period?: number;
  /** Number of emojis per code. @default 3 */
  length?: number;
  /** HMAC algorithm. @default "SHA-256" */
  algorithm?: TOTPAlgorithm;
}

export interface ParsedAuthmojiTOTPURI {
  scheme: "authmoji" | "otpauth";
  secret: string;
  issuer: string;
  accountName: string;
  period: number;
  length: number;
  algorithm: TOTPAlgorithm;
}

/**
 * Encodes raw bytes to RFC 4648 Base32 (without padding).
 */
export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]!;
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]!;
  }

  return output;
}

/**
 * Decodes an RFC 4648 Base32 string (case-insensitive, ignores spaces/hyphens/padding).
 */
export function decodeBase32(input: string): Uint8Array<ArrayBuffer> {
  const cleaned = input.replace(/[\s=-]+/g, "").toUpperCase();
  if (!cleaned) {
    throw new Error("Base32 secret must not be empty.");
  }

  const output = new Uint8Array(
    new ArrayBuffer(Math.floor((cleaned.length * 5) / 8))
  );
  let bits = 0;
  let value = 0;
  let index = 0;

  for (const char of cleaned) {
    const digit = BASE32_LOOKUP[char];
    if (digit === undefined) {
      throw new Error(`Invalid Base32 character "${char}".`);
    }

    value = (value << 5) | digit;
    bits += 5;

    if (bits >= 8) {
      output[index] = (value >>> (bits - 8)) & 0xff;
      index += 1;
      bits -= 8;
    }
  }

  return output.subarray(0, index);
}

/**
 * Generates a cryptographically random Base32-encoded TOTP secret.
 * @param byteLength Secret size in bytes (default `20` = 160 bits).
 */
export function generateTOTPSecret(byteLength = 20): string {
  if (!Number.isInteger(byteLength) || byteLength < 16) {
    throw new RangeError(
      `TOTP secret byteLength must be an integer >= 16 (received ${byteLength}).`
    );
  }
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return encodeBase32(bytes);
}

function secretToBytes(secret: string | Uint8Array): Uint8Array<ArrayBuffer> {
  if (secret instanceof Uint8Array) {
    const copy = new Uint8Array(new ArrayBuffer(secret.byteLength));
    copy.set(secret);
    return copy;
  }
  return decodeBase32(secret);
}

function uint64BigEndian(value: number): Uint8Array {
  const bytes = new Uint8Array(8);
  const view = new DataView(bytes.buffer);
  const big = BigInt(value);
  view.setBigUint64(0, big, false);
  return bytes;
}

function uint32BigEndian(value: number): Uint8Array {
  const bytes = new Uint8Array(4);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, value >>> 0, false);
  return bytes;
}

function concatBytes(
  ...chunks: readonly Uint8Array[]
): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.byteLength;
  }
  const result = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

async function importHmacKey(
  secretBytes: Uint8Array<ArrayBuffer>,
  algorithm: TOTPAlgorithm
): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: { name: algorithm } },
    false,
    ["sign"]
  );
}

class DeterministicHmacStream {
  private readonly key: CryptoKey;
  private readonly prefix: Uint8Array;
  private blockIndex = 0;
  private buffer = new Uint8Array(0);
  private offset = 0;

  constructor(key: CryptoKey, domain: Uint8Array, counter: number) {
    this.key = key;
    this.prefix = concatBytes(domain, uint64BigEndian(counter));
  }

  private async nextUint32(): Promise<number> {
    if (this.offset + 4 > this.buffer.byteLength) {
      const payload = concatBytes(
        this.prefix,
        uint32BigEndian(this.blockIndex)
      );
      this.blockIndex += 1;
      const sig = await globalThis.crypto.subtle.sign(
        "HMAC",
        this.key,
        payload
      );
      this.buffer = new Uint8Array(sig);
      this.offset = 0;
    }

    const view = new DataView(
      this.buffer.buffer,
      this.buffer.byteOffset + this.offset,
      4
    );
    this.offset += 4;
    return view.getUint32(0, false);
  }

  async nextInt(maxExclusive: number): Promise<number> {
    if (maxExclusive <= 1) {
      return 0;
    }
    const maxUint32 = 0x1_00_00_00_00;
    const limit = Math.floor(maxUint32 / maxExclusive) * maxExclusive;

    while (true) {
      const value = await this.nextUint32();
      if (value < limit) {
        return value % maxExclusive;
      }
    }
  }
}

function getTimeStep(
  timestampMs: number,
  periodSeconds: number
): {
  counter: number;
  expiresAt: number;
} {
  if (!Number.isFinite(periodSeconds) || periodSeconds <= 0) {
    throw new RangeError(
      `TOTP period must be a positive number of seconds (received ${periodSeconds}).`
    );
  }
  const periodMs = periodSeconds * 1000;
  const counter = Math.floor(timestampMs / periodMs);
  const expiresAt = (counter + 1) * periodMs;
  return { counter, expiresAt };
}

async function deriveCodeForCounter(
  key: CryptoKey,
  counter: number,
  pool: readonly string[],
  length: number
): Promise<string[]> {
  const working = [...pool];
  const stream = new DeterministicHmacStream(key, TOTP_CODE_DOMAIN, counter);

  for (let i = 0; i < length; i += 1) {
    const remaining = working.length - i;
    const j = i + (await stream.nextInt(remaining));
    const temp = working[i]!;
    working[i] = working[j]!;
    working[j] = temp;
  }

  return working.slice(0, length);
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;

  for (let i = 0; i < maxLen; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }

  return diff === 0;
}

/**
 * Generates the current Time-based One-Time Emoji Password for a shared secret.
 */
export async function generateEmojiTOTP(
  secret: string | Uint8Array,
  options?: EmojiTOTPOptions
): Promise<EmojiTOTPResult> {
  const pool = resolveEmojiPool(options?.emojis, options?.groups);
  const length = options?.length ?? 3;
  const period = options?.period ?? 30;
  const algorithm = options?.algorithm ?? "SHA-256";
  const timestamp = options?.timestamp ?? Date.now();

  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError(
      `TOTP length must be an integer >= 1 (received ${length}).`
    );
  }
  assertValidEmojiPool(pool, length);

  const { counter, expiresAt } = getTimeStep(timestamp, period);
  const key = await importHmacKey(secretToBytes(secret), algorithm);
  const emojis = await deriveCodeForCounter(key, counter, pool, length);

  return {
    emojis,
    code: emojis.join(""),
    counter,
    period,
    expiresAt,
  };
}

/**
 * Deterministically derives a shuffled emoji tap grid for the current TOTP time
 * step. Repeated calls within the same step yield the exact same choice list so
 * callers cannot extract the answer via set intersection.
 */
export async function generateEmojiTOTPChoices(
  secret: string | Uint8Array,
  options?: EmojiTOTPChoicesOptions
): Promise<EmojiTOTPChoicesResult> {
  const pool = resolveEmojiPool(options?.emojis, options?.groups);
  const length = options?.length ?? 3;
  const choiceCount = options?.choiceCount ?? 8;
  const period = options?.period ?? 30;
  const algorithm = options?.algorithm ?? "SHA-256";
  const timestamp = options?.timestamp ?? Date.now();

  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError(
      `TOTP length must be an integer >= 1 (received ${length}).`
    );
  }
  if (!Number.isInteger(choiceCount) || choiceCount < length) {
    throw new RangeError(
      `TOTP choiceCount (${choiceCount}) must be an integer >= length (${length}).`
    );
  }
  assertValidEmojiPool(pool, choiceCount);

  const { counter, expiresAt } = getTimeStep(timestamp, period);
  const key = await importHmacKey(secretToBytes(secret), algorithm);
  const answer = await deriveCodeForCounter(key, counter, pool, length);

  const answerSet = new Set(answer);
  const distractorsPool = pool.filter((emoji) => !answerSet.has(emoji));
  const distractorsNeeded = choiceCount - length;
  const stream = new DeterministicHmacStream(key, TOTP_CHOICES_DOMAIN, counter);

  for (let i = 0; i < distractorsNeeded; i += 1) {
    const remaining = distractorsPool.length - i;
    const j = i + (await stream.nextInt(remaining));
    const temp = distractorsPool[i]!;
    distractorsPool[i] = distractorsPool[j]!;
    distractorsPool[j] = temp;
  }

  const choices = [...answer, ...distractorsPool.slice(0, distractorsNeeded)];

  // Deterministically shuffle choices so answer emojis are randomly positioned.
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = await stream.nextInt(i + 1);
    const temp = choices[i]!;
    choices[i] = choices[j]!;
    choices[j] = temp;
  }

  return {
    choices,
    length,
    counter,
    period,
    expiresAt,
  };
}

/**
 * Verifies an emoji TOTP code against a shared secret across `[-window, +window]`.
 */
export async function verifyEmojiTOTP(
  secret: string | Uint8Array,
  input: string | readonly string[],
  options?: VerifyEmojiTOTPOptions
): Promise<VerifyEmojiTOTPResult> {
  const pool = resolveEmojiPool(options?.emojis, options?.groups);
  const length = options?.length ?? 3;
  const period = options?.period ?? 30;
  const algorithm = options?.algorithm ?? "SHA-256";
  const window = options?.window ?? 1;
  const timestamp = options?.timestamp ?? Date.now();

  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError(
      `TOTP length must be an integer >= 1 (received ${length}).`
    );
  }
  if (!Number.isInteger(window) || window < 0) {
    throw new RangeError(
      `TOTP window must be an integer >= 0 (received ${window}).`
    );
  }
  assertValidEmojiPool(pool, length);

  const parsed = parseEmojiSequence(input, pool);
  if (!parsed || parsed.length !== length) {
    return { valid: false, delta: null, counter: null };
  }

  const submittedCanonical = canonicalizeEmojiSequence(parsed);
  const { counter: currentCounter } = getTimeStep(timestamp, period);
  const key = await importHmacKey(secretToBytes(secret), algorithm);

  let matchedDelta: number | null = null;
  let matchedCounter: number | null = null;

  for (let delta = -window; delta <= window; delta += 1) {
    const stepCounter = currentCounter + delta;
    if (stepCounter < 0) {
      continue;
    }
    const candidate = await deriveCodeForCounter(
      key,
      stepCounter,
      pool,
      length
    );
    const candidateCanonical = canonicalizeEmojiSequence(candidate);

    if (
      constantTimeStringEqual(candidateCanonical, submittedCanonical) &&
      matchedDelta === null
    ) {
      matchedDelta = delta;
      matchedCounter = stepCounter;
    }
  }

  return {
    valid: matchedDelta !== null,
    delta: matchedDelta,
    counter: matchedCounter,
  };
}

function formatAlgorithmParam(algorithm: TOTPAlgorithm): string {
  switch (algorithm) {
    case "SHA-1":
      return "SHA1";
    case "SHA-256":
      return "SHA256";
    case "SHA-512":
      return "SHA512";
  }
}

function parseAlgorithmParam(value: string | null): TOTPAlgorithm {
  switch (value?.toUpperCase()) {
    case "SHA1":
    case "SHA-1":
      return "SHA-1";
    case "SHA512":
    case "SHA-512":
      return "SHA-512";
    case "SHA256":
    case "SHA-256":
    case undefined:
    case "":
      return "SHA-256";
    default:
      throw new Error(`Unsupported Authmoji TOTP algorithm "${value}".`);
  }
}

/**
 * Formats an `authmoji://totp/...` Key URI for QR codes and authenticator import.
 */
export function createAuthmojiTOTPURI(params: AuthmojiTOTPURIParams): string {
  const period = params.period ?? 30;
  const length = params.length ?? 3;
  const algorithm = params.algorithm ?? "SHA-256";
  const issuer = params.issuer.trim() || "Authmoji";
  const accountName = params.accountName.trim();

  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const search = new URLSearchParams({
    secret: params.secret,
    issuer,
    period: String(period),
    length: String(length),
    algorithm: formatAlgorithmParam(algorithm),
  });

  return `authmoji://totp/${label}?${search.toString()}`;
}

/**
 * Parses an `authmoji://totp/...` (or `otpauth://totp/...`) URI.
 */
export function parseAuthmojiTOTPURI(uri: string): ParsedAuthmojiTOTPURI {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(uri);
  } catch {
    throw new Error("Invalid Authmoji TOTP URI.");
  }

  const scheme = parsedUrl.protocol.replace(/:$/, "");
  if (scheme !== "authmoji" && scheme !== "otpauth") {
    throw new Error(`Unsupported TOTP URI scheme "${scheme}".`);
  }
  if (parsedUrl.host !== "totp") {
    throw new Error(`Unsupported TOTP URI type "${parsedUrl.host}".`);
  }

  const secret = parsedUrl.searchParams.get("secret");
  if (!secret) {
    throw new Error("Authmoji TOTP URI is missing required secret parameter.");
  }
  // Validate Base32 secret format.
  decodeBase32(secret);

  const rawLabel = decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, ""));
  const colonIndex = rawLabel.indexOf(":");
  const labelIssuer = colonIndex >= 0 ? rawLabel.slice(0, colonIndex) : "";
  const accountName =
    colonIndex >= 0 ? rawLabel.slice(colonIndex + 1).trim() : rawLabel.trim();
  const issuer = parsedUrl.searchParams.get("issuer") || labelIssuer;

  const periodRaw = parsedUrl.searchParams.get("period");
  const period = periodRaw ? Number(periodRaw) : 30;
  if (!Number.isInteger(period) || period <= 0) {
    throw new Error(`Invalid period "${periodRaw}" in Authmoji TOTP URI.`);
  }

  const lengthRaw = parsedUrl.searchParams.get("length");
  const length = lengthRaw ? Number(lengthRaw) : 3;
  if (!Number.isInteger(length) || length < 1) {
    throw new Error(`Invalid length "${lengthRaw}" in Authmoji TOTP URI.`);
  }

  const algorithm = parseAlgorithmParam(
    parsedUrl.searchParams.get("algorithm")
  );

  return {
    scheme,
    secret,
    issuer,
    accountName,
    period,
    length,
    algorithm,
  };
}
