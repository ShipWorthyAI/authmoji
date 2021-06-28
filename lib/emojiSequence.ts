import { EmojiSequence, EmojiSequenceStatus } from '@prisma/client';

export function isSequenceValid(emojiSequence?: EmojiSequence) {
  return (
    emojiSequence &&
    emojiSequence.attempts < Number(process.env.MAX_ATTEMPTS || 2) &&
    emojiSequence.status === EmojiSequenceStatus.PENDING
  );
}

export function getAttemptsRemaining(emojiSequence: EmojiSequence) {
  return Number(process.env.MAX_ATTEMPTS || 2) - emojiSequence.attempts;
}
