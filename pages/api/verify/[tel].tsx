import { EmojiSequence } from '@prisma/client';
import { NextApiRequest, NextApiResponse } from 'next';

import { INCORRECT_SEQUENCE, MAX_ATTEMPTS, METHOD_NOT_ALLOWED, NOT_FOUND, SUCCESS } from '../../../lib/errors';
import prisma from '../../../lib/prisma';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Get number param
  const { tel: phoneNumber } = req.query;
  const tel = typeof phoneNumber === 'string' ? phoneNumber : phoneNumber.join();

  if (req.method === 'POST') {
    let emojiSequence: EmojiSequence;
    console.log('Looking up sequence:', tel);
    try {
      emojiSequence = await prisma.emojiSequence.findUnique({
        where: {
          tel,
        },
      });
    } catch (error) {
      console.log('Sequence not found:', tel);
      return res.status(404).json(NOT_FOUND);
    }

    if (emojiSequence.attempts >= 2) {
      console.log('Already at max attempts:', tel);
      return res.status(400).json(MAX_ATTEMPTS);
    }

    const { sequence } = JSON.parse(req.body);
    console.log('Comparing:', tel, sequence, emojiSequence.answer);
    const correct = sequence == emojiSequence.answer;

    if (correct) {
      console.log('Success! Removing sequence:', tel);
      await prisma.emojiSequence.delete({ where: { tel } });
      await prisma.user.upsert({
        where: {
          tel,
        },
        update: {
          verified: true,
          attempts: {
            increment: 1,
          },
          completed: {
            increment: 1,
          },
        },
        create: {
          tel,
          verified: true,
          sequences: 1,
          attempts: 1,
          completed: 1,
        },
      });

      res.status(200).json(SUCCESS);
    } else {
      const updatedSequence = await prisma.emojiSequence.update({
        where: {
          tel,
        },
        data: {
          attempts: {
            increment: 1,
          },
        },
      });
      await prisma.user.upsert({
        where: {
          tel,
        },
        update: {
          attempts: {
            increment: 1,
          },
        },
        create: {
          tel,
          sequences: 1,
          attempts: 1,
          completed: 0,
        },
      });
      console.log('Failed! Attempts:', tel, updatedSequence.attempts);

      const remaining = Number(process.env.MAX_ATTEMPTS) - updatedSequence.attempts;
      if (remaining) {
        res.status(400).json({
          ...INCORRECT_SEQUENCE,
          message: `Wrong order: ${remaining} attempt${remaining === 1 ? '' : 's'} remaining`,
        });
      } else {
        res.status(400).json(MAX_ATTEMPTS);
      }
    }
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}
