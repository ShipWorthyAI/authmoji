import { EmojiSequence, EmojiSequenceStatus } from '@prisma/client';

import { generateEmojis } from './emojis';
import prisma from './prisma';
import { shuffle } from './shuffle';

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
  if (emojiSequence.status === EmojiSequenceStatus.PENDING) {
    return Number(process.env.MAX_ATTEMPTS || 2) - emojiSequence.attempts;
  }

  return 0;
}

export function getPendingEmojiSequenceForTel(tel: string, accountId: string) {
  return prisma.emojiSequence.findFirst({
    where: {
      tel,
      accountId,
      status: EmojiSequenceStatus.PENDING,
    },

    orderBy: {
      createdAt: 'desc',
    },
  });
}

export function getEmojiSequenceById(id: string) {
  return prisma.emojiSequence.findUnique({
    where: {
      id,
    },
    include: {
      Account: true,
    },
  });
}

export function createEmojiSequence(tel: string, accountId?: string) {
  // Generate emojis
  const emojis = generateEmojis(Number(process.env.SEQUENCE_LENGTH));

  // Use first emojis as the answer
  const answer_length = Number(process.env.ANSWER_LENGTH);
  const answer = emojis.slice(0, answer_length).join(',');

  // Reshuffle emojis to randomize the sequence order
  const sequence = shuffle(emojis).join(',');

  const newSequence = {
    accountId,
    tel,
    sequence,
    answer,
    answer_length,
  };

  console.log('Creating a new sequence', newSequence);
  return prisma.emojiSequence.create({
    data: {
      accountId,
      tel,
      sequence,
      answer,
      answer_length,
    },
  });
}
