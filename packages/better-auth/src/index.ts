export {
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
} from "./emojis.js";
export type {
  EmojiChallenge,
  EmojiDatasetEntry,
  EmojiPoolInput,
  GenerateEmojiChallengeOptions,
  GetEmojisOptions,
} from "./emojis.js";

export { AUTHMOJI_ERROR_CODES } from "./error-codes.js";
export type { AuthmojiErrorCode, AuthmojiErrorEntry } from "./error-codes.js";

export { authmojiSchema } from "./schema.js";
export { authmoji } from "./server.js";

export {
  createAuthmojiTOTPURI,
  decodeBase32,
  encodeBase32,
  generateEmojiTOTP,
  generateEmojiTOTPChoices,
  generateTOTPSecret,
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
  AuthmojiAccountLockoutOptions,
  AuthmojiBackupCodeOptions,
  AuthmojiClientOptions,
  AuthmojiMethod,
  AuthmojiOptions,
  AuthmojiOTPOptions,
  AuthmojiRecord,
  AuthmojiRedirectContext,
  AuthmojiTOTPOptions,
  Awaitable,
  SendAuthmojiOTPData,
  StoreBackupCodesOption,
  StoreOTPOption,
  UserWithAuthmoji,
} from "./types.js";
