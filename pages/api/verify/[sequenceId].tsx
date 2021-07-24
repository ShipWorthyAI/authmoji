import { EmojiSequenceStatus } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { NextApiRequest, NextApiResponse } from 'next';
import * as URI from 'urijs';

import { setCookie } from '../../../lib/cookie';
import { INCORRECT_SEQUENCE, MAX_ATTEMPTS, METHOD_NOT_ALLOWED, NOT_FOUND, SUCCESS } from '../../../lib/errors';
import { expiresIn, signToken } from '../../../lib/jwt';
import prisma from '../../../lib/prisma';
import { getURL } from '../../../lib/url';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'PUT') {
    return handlePUT(req, res);
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}

/**
 * Verify sequence for given tel
 * If successful, login
 */
const handlePUT = async (req: NextApiRequest, res: NextApiResponse) => {
  // Get number param
  const { sequenceId } = req.query;
  const emojiSequenceId = typeof sequenceId === 'string' ? sequenceId : sequenceId.join();

  console.log('Looking up sequence:', emojiSequenceId);
  const emojiSequence = await prisma.emojiSequence.findUnique({
    where: {
      id: emojiSequenceId,
    },
  });
  if (!emojiSequence) {
    console.log('Sequence not found:', emojiSequenceId);
    return res.status(404).json(NOT_FOUND);
  }

  // Make sure we're not already maxed out on this sequence
  if (emojiSequence.attempts >= 2) {
    console.log('Already at max attempts:', emojiSequenceId);
    return res.status(400).json(MAX_ATTEMPTS);
  }

  const { sequence } = JSON.parse(req.body);
  console.log('Comparing:', { emojiSequenceId, sequence, answer: emojiSequence.answer });
  const correct = sequence == emojiSequence.answer;

  // Increment attempts
  const updatedSequence = await prisma.emojiSequence.update({
    where: {
      id: emojiSequenceId,
    },
    data: {
      attempts: {
        increment: 1,
      },
    },
  });

  if (correct) {
    await prisma.emojiSequence.update({
      where: {
        id: emojiSequenceId,
      },
      data: {
        status: EmojiSequenceStatus.COMPLETED,
      },
    });

    // If there's an accountId, update the completed
    if (emojiSequence.accountId) {
      const account = await prisma.account.update({
        where: {
          id: emojiSequence.accountId,
        },
        data: {
          totalSequencesCompleted: {
            increment: 1,
          },
        },
      });

      // Sign a JWT using the account's secret token
      const code = jwt.sign(
        {
          approved: true,
          verifyId: emojiSequence.id,
          tel: emojiSequence.tel,
        },
        account.secret,
        {
          issuer: getURL(),
          audience: account.id,
          expiresIn: 60 * 5, // 5 minutes
          algorithm: 'HS256',
        },
      );

      // Redirect to callback url with code
      const redirect = new URI.default()
        .protocol(process.env.NODE_ENV === 'development' ? 'http' : 'https')
        .authority(account.domain)
        .path(account.callbackUrl ? account.callbackUrl : '/callback')
        .search({ code })
        .toString();

      res.status(200).json({
        redirect,
      });
    } else {
      // Increment the user and verify their tel
      const upsertUser = await prisma.user.upsert({
        where: {
          tel: emojiSequence.tel,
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
          tel: emojiSequence.tel,
          verified: true,
          sequences: 1,
          attempts: 1,
          completed: 1,
        },
      });

      // If no accountId, sign JWT token and return
      const token = signToken(upsertUser);

      setCookie(res, 'authmojiToken', token, {
        httpOnly: true,
        maxAge: expiresIn, // 7 days
        secure: process.env.NODE_ENV !== 'development',
        sameSite: 'lax',
        path: '/',
      });

      res.status(200).json(SUCCESS);
    }
  } else {
    if (emojiSequence.accountId) {
      // Increment the account's total failed count
      await prisma.account.update({
        where: {
          id: emojiSequence.accountId,
        },
        data: {
          totalSequencesFailed: {
            increment: 1,
          },
        },
      });
    } else {
      // Increment the account's total attempts
      await prisma.user.upsert({
        where: {
          tel: emojiSequence.tel,
        },
        update: {
          attempts: {
            increment: 1,
          },
        },
        create: {
          tel: emojiSequence.tel,
          sequences: 1,
          attempts: 1,
          completed: 0,
        },
      });
    }

    console.log('Failed! Attempts:', emojiSequence.tel, updatedSequence.attempts);

    const remaining = Number(process.env.MAX_ATTEMPTS) - updatedSequence.attempts;
    if (remaining) {
      res.status(400).json({
        ...INCORRECT_SEQUENCE,
        message: `Wrong order: ${remaining} attempt${remaining === 1 ? '' : 's'} remaining`,
      });
    } else {
      res.status(400).json(MAX_ATTEMPTS);

      await prisma.emojiSequence.update({
        where: {
          id: emojiSequenceId,
        },
        data: {
          status: EmojiSequenceStatus.FAILED,
        },
      });
    }
  }
};
