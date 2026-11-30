import { describe, expect, test } from "bun:test";

import {
  createAuthmojiTOTPURI,
  decodeBase32,
  encodeBase32,
  generateEmojiTOTP,
  generateEmojiTOTPChoices,
  generateTOTPSecret,
  parseAuthmojiTOTPURI,
  verifyEmojiTOTP,
} from "../totp.js";

describe("totp", () => {
  test("encodeBase32 and decodeBase32 follow RFC 4648 vectors", () => {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const vectors: Array<[string, string]> = [
      ["f", "MY"],
      ["fo", "MZXQ"],
      ["foo", "MZXW6"],
      ["foob", "MZXW6YQ"],
      ["fooba", "MZXW6YTB"],
      ["foobar", "MZXW6YTBOI"],
    ];

    for (const [plain, expected] of vectors) {
      const encoded = encodeBase32(encoder.encode(plain));
      expect(encoded).toBe(expected);
      expect(decoder.decode(decodeBase32(encoded))).toBe(plain);
      expect(decoder.decode(decodeBase32(encoded.toLowerCase()))).toBe(plain);
    }

    // Ignores padding and spaces
    expect(decoder.decode(decodeBase32("MZXW 6YTB OI===="))).toBe("foobar");
    expect(() => decodeBase32("INVALID!1890")).toThrow();
    expect(() => decodeBase32("")).toThrow();
  });

  test("generateTOTPSecret produces valid Base32 secret of requested size", () => {
    const secret = generateTOTPSecret();
    expect(decodeBase32(secret).byteLength).toBe(20);

    const secret32 = generateTOTPSecret(32);
    expect(decodeBase32(secret32).byteLength).toBe(32);

    expect(() => generateTOTPSecret(8)).toThrow();
  });

  test("generateEmojiTOTP is deterministic per time step and rotates on next step", async () => {
    const secret = generateTOTPSecret();
    const t0 = 1_700_000_010_000;
    const t0SameStep = t0 + 10_000; // Still in same 30s bucket
    const t1NextStep = t0 + 30_000;

    const first = await generateEmojiTOTP(secret, {
      timestamp: t0,
      period: 30,
      length: 4,
    });
    const same = await generateEmojiTOTP(secret, {
      timestamp: t0SameStep,
      period: 30,
      length: 4,
    });
    const next = await generateEmojiTOTP(secret, {
      timestamp: t1NextStep,
      period: 30,
      length: 4,
    });

    expect(first.emojis).toHaveLength(4);
    expect(new Set(first.emojis).size).toBe(4);
    expect(first.code).toBe(first.emojis.join(""));
    expect(same.emojis).toEqual(first.emojis);
    expect(same.counter).toBe(first.counter);
    expect(next.counter).toBe(first.counter + 1);
    expect(next.emojis).not.toEqual(first.emojis);
  });

  test("generateEmojiTOTPChoices is deterministic within the same step to prevent set-intersection leaks", async () => {
    const secret = generateTOTPSecret();
    const timestamp = 1_700_000_010_000;

    const totp = await generateEmojiTOTP(secret, { timestamp, length: 3 });
    const choicesA = await generateEmojiTOTPChoices(secret, {
      timestamp,
      length: 3,
      choiceCount: 8,
    });
    const choicesB = await generateEmojiTOTPChoices(secret, {
      timestamp: timestamp + 5_000,
      length: 3,
      choiceCount: 8,
    });
    const nextChoices = await generateEmojiTOTPChoices(secret, {
      timestamp: timestamp + 30_000,
      length: 3,
      choiceCount: 8,
    });

    expect(choicesA.choices).toHaveLength(8);
    expect(new Set(choicesA.choices).size).toBe(8);
    for (const emoji of totp.emojis) {
      expect(choicesA.choices).toContain(emoji);
    }

    // Exact same order within the same 30s window
    expect(choicesB.choices).toEqual(choicesA.choices);
    expect(choicesB.counter).toBe(choicesA.counter);

    // Rotates cleanly on the next step
    expect(nextChoices.counter).toBe(choicesA.counter + 1);
    expect(nextChoices.choices).not.toEqual(choicesA.choices);
  });

  test("verifyEmojiTOTP validates current, skewed, and invalid codes", async () => {
    const secret = generateTOTPSecret();
    const baseTime = 1_700_000_040_000;

    const prev = await generateEmojiTOTP(secret, {
      timestamp: baseTime - 30_000,
    });
    const curr = await generateEmojiTOTP(secret, { timestamp: baseTime });
    const next = await generateEmojiTOTP(secret, {
      timestamp: baseTime + 30_000,
    });
    const tooOld = await generateEmojiTOTP(secret, {
      timestamp: baseTime - 60_000,
    });

    const currResult = await verifyEmojiTOTP(secret, curr.code, {
      timestamp: baseTime,
      window: 1,
    });
    expect(currResult).toEqual({
      valid: true,
      delta: 0,
      counter: curr.counter,
    });

    const arrayResult = await verifyEmojiTOTP(secret, curr.emojis, {
      timestamp: baseTime,
      window: 1,
    });
    expect(arrayResult.valid).toBe(true);

    const prevResult = await verifyEmojiTOTP(secret, prev.code, {
      timestamp: baseTime,
      window: 1,
    });
    expect(prevResult).toEqual({
      valid: true,
      delta: -1,
      counter: prev.counter,
    });

    const nextResult = await verifyEmojiTOTP(secret, next.code, {
      timestamp: baseTime,
      window: 1,
    });
    expect(nextResult).toEqual({
      valid: true,
      delta: 1,
      counter: next.counter,
    });

    // Outside skew window
    const oldResult = await verifyEmojiTOTP(secret, tooOld.code, {
      timestamp: baseTime,
      window: 1,
    });
    expect(oldResult).toEqual({ valid: false, delta: null, counter: null });

    // Reversed order must fail
    const reversed = [...curr.emojis].reverse();
    const reversedResult = await verifyEmojiTOTP(secret, reversed, {
      timestamp: baseTime,
      window: 1,
    });
    expect(reversedResult.valid).toBe(false);

    // Invalid input
    const badResult = await verifyEmojiTOTP(secret, "invalid", {
      timestamp: baseTime,
    });
    expect(badResult.valid).toBe(false);
  });

  test("createAuthmojiTOTPURI and parseAuthmojiTOTPURI roundtrip cleanly", () => {
    const secret = generateTOTPSecret();
    const uri = createAuthmojiTOTPURI({
      secret,
      issuer: "Acme App",
      accountName: "ada@example.com",
      period: 45,
      length: 4,
      algorithm: "SHA-512",
    });

    expect(uri.startsWith("authmoji://totp/")).toBe(true);

    const parsed = parseAuthmojiTOTPURI(uri);
    expect(parsed).toEqual({
      scheme: "authmoji",
      secret,
      issuer: "Acme App",
      accountName: "ada@example.com",
      period: 45,
      length: 4,
      algorithm: "SHA-512",
    });

    // Also parses otpauth:// URIs
    const otpauthUri = uri.replace("authmoji://", "otpauth://");
    expect(parseAuthmojiTOTPURI(otpauthUri).scheme).toBe("otpauth");

    expect(() => parseAuthmojiTOTPURI("https://example.com")).toThrow();
    expect(() =>
      parseAuthmojiTOTPURI("authmoji://hotp/test?secret=MZXW6")
    ).toThrow();
    expect(() => parseAuthmojiTOTPURI("authmoji://totp/test")).toThrow();
  });
});
