import type { CompactEmoji, Emoji, GroupKey } from "emojibase";
import compactEmojis from "emojibase-data/en/compact.json" with { type: "json" };
import groupMeta from "emojibase-data/meta/groups.json" with { type: "json" };

const VARIATION_SELECTOR_16 = "\uFE0F";
const SEPARATOR_CHARS = new Set([" ", "\t", "\n", "\r", ",", "-", "|"]);

const GROUP_KEY_TO_ID = new Map<GroupKey, number>(
  Object.entries(groupMeta.groups).map(([id, key]) => [
    key as GroupKey,
    Number(id),
  ])
);

const COMPONENT_GROUP_ID = GROUP_KEY_TO_ID.get("component") ?? 2;

export type EmojiDatasetEntry = CompactEmoji | Emoji;

/**
 * Accepted emoji alphabet input: plain emoji strings or an Emojibase dataset
 * (`CompactEmoji[]` from `compact.json` or `Emoji[]` from `data.json`).
 */
export type EmojiPoolInput =
  readonly string[] | readonly CompactEmoji[] | readonly Emoji[];

export interface GetEmojisOptions {
  /**
   * Filter the Emojibase dataset to specific groups (e.g. `["smileys-emotion", "animals-nature"]`).
   * Defaults to all standalone emoji groups (excluding `"component"` and uncategorized regional indicators).
   */
  groups?: readonly GroupKey[];
  /**
   * Include Unicode component entries (skin tones, hair styles).
   * @default false
   */
  includeComponents?: boolean;
}

export interface EmojiChallenge {
  /** Ordered emoji array the user must match. */
  emojis: string[];
  /** Concatenated emoji string (e.g. `"😍🤩🍣"`). */
  code: string;
  /** Shuffled tap-grid options containing the answer plus distractors. Empty when `choiceCount` is `0`. */
  choices: string[];
}

export interface GenerateEmojiChallengeOptions {
  /** Custom emoji alphabet or Emojibase dataset. Defaults to `getDefaultEmojis()`. */
  emojis?: EmojiPoolInput;
  /** Filter default Emojibase dataset by group keys when `emojis` is omitted. */
  groups?: readonly GroupKey[];
  /** Number of emojis in the secret answer sequence. @default 3 */
  length?: number;
  /**
   * Number of shuffled emojis returned as tap-grid choices.
   * Set to `0` to omit choices.
   * @default 8
   */
  choiceCount?: number;
}

function getUnicodeFromEntry(entry: EmojiDatasetEntry): string {
  return "unicode" in entry ? entry.unicode : entry.emoji;
}

/**
 * Extracts standalone emoji characters from an Emojibase dataset (`compact.json` or `data.json`),
 * excluding uncategorized regional indicators and (by default) non-standalone components.
 */
export function getEmojisFromDataset(
  dataset: readonly EmojiDatasetEntry[] = compactEmojis,
  options?: GetEmojisOptions
): readonly string[] {
  const allowedGroupIds = options?.groups
    ? new Set(
        options.groups.map((key) => {
          const id = GROUP_KEY_TO_ID.get(key);
          if (id === undefined) {
            throw new Error(`Unknown Emojibase group key "${key}".`);
          }
          return id;
        })
      )
    : null;

  const includeComponents = options?.includeComponents ?? false;
  const result: string[] = [];

  for (const entry of dataset) {
    if (entry.group === undefined) {
      continue;
    }
    if (!includeComponents && entry.group === COMPONENT_GROUP_ID) {
      continue;
    }
    if (allowedGroupIds && !allowedGroupIds.has(entry.group)) {
      continue;
    }
    result.push(getUnicodeFromEntry(entry));
  }

  return result;
}

let cachedDefaultEmojis: readonly string[] | null = null;

/**
 * Returns the default emoji alphabet derived from `emojibase-data/en/compact.json`.
 */
export function getDefaultEmojis(
  options?: GetEmojisOptions
): readonly string[] {
  if (!options?.groups && !options?.includeComponents) {
    cachedDefaultEmojis ??= getEmojisFromDataset(compactEmojis);
    return cachedDefaultEmojis;
  }
  return getEmojisFromDataset(compactEmojis, options);
}

/**
 * Resolves either a string array, an Emojibase dataset (`CompactEmoji[]` / `Emoji[]`),
 * or optional Emojibase group filter into a string array of emoji characters.
 */
export function resolveEmojiPool(
  emojis?: EmojiPoolInput,
  groups?: readonly GroupKey[]
): readonly string[] {
  if (!emojis) {
    return getDefaultEmojis(groups ? { groups } : undefined);
  }
  if (emojis.length === 0) {
    return [];
  }
  if (typeof emojis[0] === "string") {
    return emojis as readonly string[];
  }
  return getEmojisFromDataset(
    emojis as readonly EmojiDatasetEntry[],
    groups ? { groups } : undefined
  );
}

/**
 * Normalizes an emoji for comparison by applying NFC normalization and
 * stripping optional emoji variation selectors (U+FE0F).
 */
export function normalizeEmoji(emoji: string): string {
  return emoji.trim().normalize("NFC").replaceAll(VARIATION_SELECTOR_16, "");
}

/**
 * Validates that an emoji pool contains at least `minSize` unique emojis
 * (after variation-selector normalization).
 */
export function assertValidEmojiPool(
  emojis: readonly string[],
  minSize: number
): readonly string[] {
  if (emojis.length < minSize) {
    throw new Error(
      `Authmoji emoji pool must contain at least ${minSize} emojis (received ${emojis.length}).`
    );
  }

  const seen = new Set<string>();
  for (const emoji of emojis) {
    const normalized = normalizeEmoji(emoji);
    if (!normalized) {
      throw new Error("Authmoji emoji pool must not contain empty entries.");
    }
    if (seen.has(normalized)) {
      throw new Error(
        `Authmoji emoji pool contains duplicate emoji "${emoji}" after normalization.`
      );
    }
    seen.add(normalized);
  }

  return emojis;
}

interface PoolEntry {
  normalized: string;
  canonical: string;
}

interface PoolLookup {
  byNormalized: Map<string, string>;
  byFirstCodePoint: Map<number, PoolEntry[]>;
}

const poolLookupCache = new WeakMap<readonly string[], PoolLookup>();

function getPoolLookup(pool: readonly string[]): PoolLookup {
  const cached = poolLookupCache.get(pool);
  if (cached) {
    return cached;
  }

  const byNormalized = new Map<string, string>();
  const byFirstCodePoint = new Map<number, PoolEntry[]>();

  for (const emoji of pool) {
    const normalized = normalizeEmoji(emoji);
    if (!normalized || byNormalized.has(normalized)) {
      continue;
    }
    byNormalized.set(normalized, emoji);

    const firstCodePoint = normalized.codePointAt(0);
    if (firstCodePoint === undefined) {
      continue;
    }
    const bucket = byFirstCodePoint.get(firstCodePoint);
    const entry: PoolEntry = { normalized, canonical: emoji };
    if (bucket) {
      bucket.push(entry);
    } else {
      byFirstCodePoint.set(firstCodePoint, [entry]);
    }
  }

  // Match longest sequences first within each codepoint bucket (e.g. ZWJ before base).
  for (const bucket of byFirstCodePoint.values()) {
    if (bucket.length > 1) {
      bucket.sort((a, b) => b.normalized.length - a.normalized.length);
    }
  }

  const lookup: PoolLookup = { byNormalized, byFirstCodePoint };
  poolLookupCache.set(pool, lookup);
  return lookup;
}

/**
 * Cryptographically secure unbiased integer in `[0, maxExclusive)`.
 */
export function cryptoRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new RangeError(
      `maxExclusive must be a positive integer, received ${maxExclusive}`
    );
  }
  if (maxExclusive === 1) {
    return 0;
  }

  const maxUint32 = 0x1_00_00_00_00;
  const limit = Math.floor(maxUint32 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);

  while (true) {
    globalThis.crypto.getRandomValues(buffer);
    const value = buffer[0]!;
    if (value < limit) {
      return value % maxExclusive;
    }
  }
}

/**
 * Cryptographically secure Fisher-Yates shuffle returning a new array.
 */
export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const array = [...items];
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomInt(i + 1);
    const temp = array[i]!;
    array[i] = array[j]!;
    array[j] = temp;
  }
  return array;
}

/**
 * Generates a cryptographically random Authmoji challenge with an ordered
 * answer sequence and an optional shuffled choice grid.
 */
export function generateEmojiChallenge(
  options?: GenerateEmojiChallengeOptions
): EmojiChallenge {
  const pool = resolveEmojiPool(options?.emojis, options?.groups);
  const length = options?.length ?? 3;
  const choiceCount = options?.choiceCount ?? 8;

  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError(
      `Authmoji length must be an integer >= 1 (received ${length}).`
    );
  }
  if (!Number.isInteger(choiceCount) || choiceCount < 0) {
    throw new RangeError(
      `Authmoji choiceCount must be an integer >= 0 (received ${choiceCount}).`
    );
  }
  if (choiceCount > 0 && choiceCount < length) {
    throw new RangeError(
      `Authmoji choiceCount (${choiceCount}) must be 0 or >= length (${length}).`
    );
  }

  const minPoolSize = Math.max(length, choiceCount);
  assertValidEmojiPool(pool, minPoolSize);

  const selected = cryptoShuffle(pool).slice(0, minPoolSize);
  const answer = selected.slice(0, length);
  const choices = choiceCount > 0 ? cryptoShuffle(selected) : [];

  return {
    emojis: answer,
    code: answer.join(""),
    choices,
  };
}

/**
 * Strictly parses an emoji sequence from either an array of emojis or a
 * string (concatenated or separated by commas/spaces/hyphens).
 * Returns `null` if the input contains unrecognized characters or non-pool emojis.
 */
export function parseEmojiSequence(
  input: string | readonly string[],
  pool?: EmojiPoolInput
): string[] | null {
  const resolvedPool = resolveEmojiPool(pool);
  const { byNormalized, byFirstCodePoint } = getPoolLookup(resolvedPool);

  if (Array.isArray(input)) {
    const result: string[] = [];
    for (const item of input) {
      if (typeof item !== "string") {
        return null;
      }
      const canonical = byNormalized.get(normalizeEmoji(item));
      if (!canonical) {
        return null;
      }
      result.push(canonical);
    }
    return result.length > 0 ? result : null;
  }

  if (typeof input !== "string") {
    return null;
  }

  const normalizedInput = input
    .trim()
    .normalize("NFC")
    .replaceAll(VARIATION_SELECTOR_16, "");
  if (!normalizedInput) {
    return null;
  }

  const result: string[] = [];
  let index = 0;

  while (index < normalizedInput.length) {
    const char = normalizedInput[index]!;
    if (SEPARATOR_CHARS.has(char)) {
      index += 1;
      continue;
    }

    const codePoint = normalizedInput.codePointAt(index);
    const bucket =
      codePoint !== undefined ? byFirstCodePoint.get(codePoint) : undefined;
    const match = bucket?.find((entry) =>
      normalizedInput.startsWith(entry.normalized, index)
    );
    if (!match) {
      return null;
    }

    result.push(match.canonical);
    index += match.normalized.length;
  }

  return result.length > 0 ? result : null;
}

/**
 * Leniently extracts recognized emojis from arbitrary text such as SMS
 * messages or WebOTP autofill payloads.
 */
export function extractEmojisFromText(
  text: string,
  pool?: EmojiPoolInput
): string[] {
  const resolvedPool = resolveEmojiPool(pool);
  const { byFirstCodePoint } = getPoolLookup(resolvedPool);
  const normalizedText = text
    .normalize("NFC")
    .replaceAll(VARIATION_SELECTOR_16, "");
  const matched: string[] = [];
  let index = 0;

  while (index < normalizedText.length) {
    const codePoint = normalizedText.codePointAt(index);
    const bucket =
      codePoint !== undefined ? byFirstCodePoint.get(codePoint) : undefined;
    const found = bucket?.find((entry) =>
      normalizedText.startsWith(entry.normalized, index)
    );
    if (found) {
      matched.push(found.canonical);
      index += found.normalized.length;
    } else {
      index += codePoint !== undefined && codePoint > 0xffff ? 2 : 1;
    }
  }

  return matched;
}

/**
 * Formats an emoji array as a string (default concatenated with no separator).
 */
export function formatEmojiSequence(
  emojis: readonly string[],
  separator = ""
): string {
  return emojis.join(separator);
}

/**
 * Canonical normalized representation used for hashing and constant-time comparison.
 */
export function canonicalizeEmojiSequence(emojis: readonly string[]): string {
  return emojis.map(normalizeEmoji).join(",");
}
