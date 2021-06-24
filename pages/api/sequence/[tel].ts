import { EmojiSequence } from '@prisma/client';
import { NextApiRequest, NextApiResponse } from 'next';

import { generateEmojis } from '../../../lib/emojis';
import { INVALID_TEL, METHOD_NOT_ALLOWED, NOT_FOUND, TOO_MANY_SEQUENCES } from '../../../lib/errors';
import prisma from '../../../lib/prisma';
import { shuffle } from '../../../lib/shuffle';
import { sendMessage } from '../../../lib/twilio';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    return handleGET(req, res);
  } else if (req.method === 'PUT') {
    return handlePUT(req, res);
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}

/**
 * Get current sequence for a given tel
 */
const handleGET = async (req: NextApiRequest, res: NextApiResponse) => {
  // Get number param
  const { tel: phoneNumber } = req.query;
  const tel = typeof phoneNumber === 'string' ? phoneNumber : phoneNumber.join();

  try {
    const emojiSequence = await prisma.emojiSequence.findUnique({
      where: {
        tel,
      },
    });

    res.status(200).json({
      sequence: emojiSequence.sequence,
      answer_length: emojiSequence.answer_length,
      attempts: emojiSequence.attempts,
    });
  } catch (error) {
    res.status(404).json(NOT_FOUND);
  }
};

/**
 * Upsert sequence for a given tel
 */
const handlePUT = async (req: NextApiRequest, res: NextApiResponse) => {
  // Get number param
  const { tel: phoneNumber } = req.query;
  const tel = typeof phoneNumber === 'string' ? phoneNumber : phoneNumber.join();

  if (!tel || tel.length !== 10) {
    console.log('Invalid tel:', tel);
    return res.status(400).json(INVALID_TEL);
  }

  try {
    const user = await prisma.user.findUnique({
      where: {
        tel,
      },
    });
    if (user && user.sequences >= Number(process.env.MAX_SEQUENCES)) {
      return res.status(429).json(TOO_MANY_SEQUENCES);
    }
  } catch {}

  try {
    const existingSequence = await prisma.emojiSequence.findUnique({
      where: {
        tel,
      },
    });
    if (isSequenceValid(existingSequence)) {
      // We already have a sequence, so let's use it instead of creating a new one
      return res.status(200).json({
        sequence: existingSequence.sequence,
        answer_length: existingSequence.answer_length,
        attempts: existingSequence.attempts,
        attempts_remaining: getAttemptsRemaining(existingSequence),
      });
    }
  } catch (error) {}

  // Generate emojis
  const emojis = generateEmojis(Number(process.env.SEQUENCE_LENGTH));

  // Use first emojis as the answer
  const answer_length = Number(process.env.ANSWER_LENGTH);
  const answer = emojis.slice(0, answer_length).join(',');

  // Reshuffle emojis to randomize the sequence order
  const sequence = shuffle(emojis).join(',');

  // Upsert into DB
  console.log('New sequence:', { tel, sequence, answer });
  const emojiSequence = await prisma.emojiSequence.upsert({
    where: {
      tel,
    },
    update: {
      sequence,
      answer,
      answer_length,
      attempts: 0,
    },
    create: {
      tel,
      sequence,
      answer,
      answer_length,
    },
  });
  await prisma.user.upsert({
    where: {
      tel,
    },
    update: {
      sequences: {
        increment: 1,
      },
    },
    create: {
      tel,
      sequences: 1,
    },
  });

  console.log('Sending text message:', tel);
  // TODO: Handle error
  await sendMessage(tel, `Your Authmoji sequence:\n${answer.replace(/,/g, '')}`);

  // Return emojis to client
  res.status(200).json({
    sequence,
    answer_length: emojiSequence.answer_length,
    attempts: emojiSequence.attempts,
    attempts_remaining: getAttemptsRemaining(emojiSequence),
  });
};

const isSequenceValid = (emojiSequence?: EmojiSequence) => {
  return emojiSequence && emojiSequence.attempts < Number(process.env.MAX_ATTEMPTS || 2);
};

const getAttemptsRemaining = (emojiSequence: EmojiSequence) => {
  return Number(process.env.MAX_ATTEMPTS || 2) - emojiSequence.attempts;
};
