import { cryptoShuffle, getDefaultEmojis } from "@authmoji/better-auth/emojis";

export const emojis: readonly string[] = getDefaultEmojis();

export function generateEmojis(count = 8): string[] {
  return cryptoShuffle(emojis).slice(0, count);
}
