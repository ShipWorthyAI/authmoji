import { db } from "@/db";
import {
  type Account,
  type EmojiSequence,
  emojiSequences,
  EmojiSequenceStatus,
} from "@/db/schema";

import { generateEmojis } from "./emojis";
import { shuffle } from "./shuffle";

function expiresInMs(): number {
  return Number(process.env.SEQUENCE_EXPIRE_MINUTES || 30) * 60_000;
}

function isSequenceExpired(
  emojiSequence: Pick<EmojiSequence, "createdAt">
): boolean {
  return (
    new Date(emojiSequence.createdAt).getTime() + expiresInMs() < Date.now()
  );
}

export function isSequenceValid(
  sequence: Pick<EmojiSequence, "createdAt"> &
    Partial<Pick<EmojiSequence, "status" | "attempts">>
): boolean {
  if (isSequenceExpired(sequence)) {
    return false;
  }

  if (
    sequence.status !== undefined &&
    sequence.status !== EmojiSequenceStatus.PENDING
  ) {
    return false;
  }

  if (
    sequence.status !== undefined &&
    sequence.attempts !== undefined &&
    getAttemptsRemaining({
      status: sequence.status,
      attempts: sequence.attempts,
    }) <= 0
  ) {
    return false;
  }

  return true;
}

export function getAttemptsRemaining(
  sequence: Pick<EmojiSequence, "status" | "attempts">
): number {
  if (sequence.status === EmojiSequenceStatus.PENDING) {
    return Math.max(
      0,
      Number(process.env.MAX_ATTEMPTS || 2) - sequence.attempts
    );
  }

  return 0;
}

export async function getPendingEmojiSequenceForTel(
  tel: string,
  accountId: string
): Promise<EmojiSequence | null> {
  const result = await db.query.emojiSequences.findFirst({
    where: {
      tel,
      accountId,
      status: EmojiSequenceStatus.PENDING,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return result ?? null;
}

export async function getEmojiSequenceById(
  id: string
): Promise<(EmojiSequence & { account: Account | null }) | null> {
  const result = await db.query.emojiSequences.findFirst({
    where: { id },
    with: { account: true },
  });

  return result ?? null;
}

export async function createEmojiSequence(
  tel: string,
  accountId: string
): Promise<EmojiSequence> {
  const sequenceLength = Number(process.env.SEQUENCE_LENGTH || 8);
  const answerLength = Number(process.env.ANSWER_LENGTH || 3);

  // Generate emojis
  const emojis = generateEmojis(sequenceLength);

  // Use first emojis as the answer
  const answer = emojis.slice(0, answerLength).join(",");

  // Reshuffle emojis to randomize the sequence order
  const sequence = shuffle(emojis).join(",");

  const newSequence = {
    accountId,
    tel,
    sequence,
    answer,
    answer_length: answerLength,
  };

  console.log("Creating a new sequence", newSequence);

  const [created] = await db
    .insert(emojiSequences)
    .values(newSequence)
    .returning();

  if (!created) {
    throw new Error("Failed to create emoji sequence");
  }

  return created;
}
