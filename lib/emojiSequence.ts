import { EmojiSequence, EmojiSequenceStatus } from '@prisma/client';

export function isSequenceValid(emojiSequence?: EmojiSequence) {
  return (
    emojiSequence &&
    emojiSequence.status === EmojiSequenceStatus.PENDING &&
    getAttemptsRemaining(emojiSequence) &&
    !isSequenceExpired(emojiSequence)
  );
}

function isSequenceExpired(emojiSequence: EmojiSequence) {
  return new Date(emojiSequence.createdAt).getTime() + expiresInMs() < new Date().getTime();
}

function expiresInMs() {
  return Number(process.env.SEQUENCE_EXPIRE_MINUTES || 30) * 60000;
}

export function getAttemptsRemaining(emojiSequence: EmojiSequence) {
  return Number(process.env.MAX_ATTEMPTS || 2) - emojiSequence.attempts;
}
