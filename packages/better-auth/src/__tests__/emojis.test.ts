import { describe, expect, test } from "bun:test";

import compactEmojis from "emojibase-data/en/compact.json" with { type: "json" };

import {
  assertValidEmojiPool,
  canonicalizeEmojiSequence,
  cryptoRandomInt,
  cryptoShuffle,
  extractEmojisFromText,
  formatEmojiSequence,
  generateEmojiChallenge,
  getDefaultEmojis,
  getEmojisFromDataset,
  normalizeEmoji,
  parseEmojiSequence,
  resolveEmojiPool,
} from "../emojis.js";

describe("emojis", () => {
  test("getDefaultEmojis derives unique standalone emojis from emojibase-data", () => {
    const defaults = getDefaultEmojis();
    expect(defaults.length).toBeGreaterThan(1500);
    expect(() => assertValidEmojiPool(defaults, defaults.length)).not.toThrow();

    const normalized = new Set(defaults.map(normalizeEmoji));
    expect(normalized.size).toBe(defaults.length);

    // Excludes regional indicator components and skin-tone modifiers by default
    expect(defaults).not.toContain("🇦");
    expect(defaults).not.toContain("🏻");

    // Memoized default instance
    expect(getDefaultEmojis()).toBe(defaults);
  });

  test("getEmojisFromDataset and resolveEmojiPool support Emojibase groups and datasets", () => {
    const foodOnly = getDefaultEmojis({ groups: ["food-drink"] });
    expect(foodOnly.length).toBeGreaterThan(100);
    expect(foodOnly).toContain("🍣");
    expect(foodOnly).toContain("🍕");
    expect(foodOnly).not.toContain("🚀");

    const fromCompact = resolveEmojiPool(compactEmojis, ["travel-places"]);
    expect(fromCompact).toContain("🚀");
    expect(fromCompact).not.toContain("🍣");

    const withComponents = getEmojisFromDataset(compactEmojis, {
      includeComponents: true,
    });
    expect(withComponents).toContain("🏻");
    expect(withComponents.length).toBeGreaterThan(getDefaultEmojis().length);

    expect(() =>
      getEmojisFromDataset(compactEmojis, {
        // @ts-expect-error testing invalid group key at runtime
        groups: ["nonexistent-group"],
      })
    ).toThrow();
  });

  test("normalizeEmoji strips variation selector-16 and trims", () => {
    expect(normalizeEmoji("❤️")).toBe(normalizeEmoji("❤"));
    expect(normalizeEmoji("✈️")).toBe(normalizeEmoji("✈"));
    expect(normalizeEmoji("  🚀  ")).toBe("🚀");
  });

  test("assertValidEmojiPool rejects duplicates, empty entries, and undersized pools", () => {
    expect(() => assertValidEmojiPool(["😍", "🤩"], 3)).toThrow();
    expect(() => assertValidEmojiPool(["😍", ""], 2)).toThrow();
    expect(() => assertValidEmojiPool(["❤", "❤️", "🚀"], 3)).toThrow();
    expect(() => assertValidEmojiPool(["😍", "🤩", "🍣"], 3)).not.toThrow();
  });

  test("generateEmojiChallenge returns distinct answer emojis contained in choices", () => {
    const challenge = generateEmojiChallenge({ length: 4, choiceCount: 10 });

    expect(challenge.emojis).toHaveLength(4);
    expect(new Set(challenge.emojis).size).toBe(4);
    expect(challenge.code).toBe(challenge.emojis.join(""));
    expect(challenge.choices).toHaveLength(10);
    expect(new Set(challenge.choices).size).toBe(10);

    for (const emoji of challenge.emojis) {
      expect(challenge.choices).toContain(emoji);
    }

    // Group-filtered challenge stays within requested Emojibase groups
    const foodPool = getDefaultEmojis({ groups: ["food-drink"] });
    const foodChallenge = generateEmojiChallenge({
      groups: ["food-drink"],
      length: 3,
      choiceCount: 8,
    });
    for (const emoji of foodChallenge.choices) {
      expect(foodPool).toContain(emoji);
    }
  });

  test("generateEmojiChallenge supports choiceCount = 0 and validates bounds", () => {
    const noChoices = generateEmojiChallenge({ length: 3, choiceCount: 0 });
    expect(noChoices.emojis).toHaveLength(3);
    expect(noChoices.choices).toEqual([]);

    expect(() =>
      generateEmojiChallenge({ length: 0, choiceCount: 8 })
    ).toThrow();
    expect(() =>
      generateEmojiChallenge({ length: 5, choiceCount: 3 })
    ).toThrow();
  });

  test("parseEmojiSequence handles concatenated, separated, array, ZWJ, and VS-16 inputs", () => {
    expect(parseEmojiSequence("😍🤩🍣")).toEqual(["😍", "🤩", "🍣"]);
    expect(parseEmojiSequence("😍,🤩,🍣")).toEqual(["😍", "🤩", "🍣"]);
    expect(parseEmojiSequence("😍 🤩 - 🍣")).toEqual(["😍", "🤩", "🍣"]);
    expect(parseEmojiSequence(["😍", "🤩", "🍣"])).toEqual(["😍", "🤩", "🍣"]);

    // Variation selector variants normalize to canonical Emojibase forms
    expect(parseEmojiSequence("❤✈🍣")).toEqual(["❤️", "✈️", "🍣"]);
    expect(parseEmojiSequence(["❤", "✈", "🍣"])).toEqual(["❤️", "✈️", "🍣"]);

    // ZWJ multi-codepoint emojis
    expect(parseEmojiSequence("🙇‍♂️🏴‍☠️🏋️‍♂️")).toEqual(["🙇‍♂️", "🏴‍☠️", "🏋️‍♂️"]);

    // Rejects invalid / unrecognized characters strictly
    expect(parseEmojiSequence("")).toBeNull();
    expect(parseEmojiSequence("😍abc🤩")).toBeNull();
    expect(parseEmojiSequence("not-an-emoji")).toBeNull();
    expect(parseEmojiSequence(["😍", "invalid"])).toBeNull();
  });

  test("extractEmojisFromText pulls emojis from SMS / WebOTP payloads", () => {
    const sms = "😍🤩🍣 is your Authmoji.\n\n@example.com #😍🤩🍣";
    expect(extractEmojisFromText(sms)).toEqual([
      "😍",
      "🤩",
      "🍣",
      "😍",
      "🤩",
      "🍣",
    ]);
  });

  test("formatEmojiSequence and canonicalizeEmojiSequence format cleanly", () => {
    expect(formatEmojiSequence(["😍", "🤩", "🍣"])).toBe("😍🤩🍣");
    expect(formatEmojiSequence(["😍", "🤩", "🍣"], ",")).toBe("😍,🤩,🍣");
    expect(canonicalizeEmojiSequence(["❤️", "✈️"])).toBe(
      canonicalizeEmojiSequence(["❤", "✈"])
    );
  });

  test("cryptoRandomInt and cryptoShuffle preserve elements without mutating input", () => {
    for (let i = 0; i < 50; i += 1) {
      const n = cryptoRandomInt(7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
    }
    expect(cryptoRandomInt(1)).toBe(0);
    expect(() => cryptoRandomInt(0)).toThrow();

    const original = ["a", "b", "c", "d", "e"];
    const shuffled = cryptoShuffle(original);
    expect(original).toEqual(["a", "b", "c", "d", "e"]);
    expect(shuffled.toSorted()).toEqual(original);
  });
});
