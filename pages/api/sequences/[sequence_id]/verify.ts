import { Account, EmojiSequence, EmojiSequenceStatus, User } from '@prisma/client';
import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAccountBySecret } from '../../../../lib/accounts';
import { setCookie } from '../../../../lib/cookie';
import { initCorsMiddleware, isSameOriginRequest } from '../../../../lib/cors';
import {
  ACCOUNT_NOT_FOUND,
  INCORRECT_SEQUENCE,
  INVALID_API_KEY,
  MAX_ATTEMPTS,
  METHOD_NOT_ALLOWED,
  SEQUENCE_NOT_FOUND,
} from '../../../../lib/errors';
import { expiresIn, getAPIKey, signSequenceToken, signUserToken } from '../../../../lib/jwt';
import prisma from '../../../../lib/prisma';
import { getAttemptsRemaining, getEmojiSequenceById } from '../../../../lib/sequences';
import { getAppUrl } from '../../../../lib/url';

// Initialize the cors middleware
const cors = initCorsMiddleware(['PUT', 'OPTIONS']);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  await cors(req, res);

  if (req.method === 'PUT') {
    return VerifySequence(req, res);
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}

export default withSentry(handler);

const VerifySequence = async (req: NextApiRequest, res: NextApiResponse) => {
  const apiKey = getAPIKey(req);
  let account: Account | null = null;

  if (apiKey || !isSameOriginRequest(req)) {
    // Validate API key for cross-origin requests
    if (!apiKey) {
      res.status(401).json(INVALID_API_KEY);
      res.end();
      return;
    }

    account = await getAccountBySecret(apiKey);
    if (!account) {
      res.status(404).json(ACCOUNT_NOT_FOUND);
      res.end();
      return;
    }
  }

  const { sequence_id } = req.query;

  const emojiSequence = await getEmojiSequenceById(String(sequence_id));
  if (!emojiSequence || emojiSequence.status === EmojiSequenceStatus.COMPLETED) {
    res.status(404).json(SEQUENCE_NOT_FOUND);
    res.end();
    return;
  }

  // Make sure we're not already maxed out on this sequence
  const attemptsRemaining = getAttemptsRemaining(emojiSequence);
  if (!attemptsRemaining) {
    console.log('Already at max attempts:', sequence_id);
    return res.status(400).json(MAX_ATTEMPTS);
  }

  const { emojis } = req.body;
  console.log('Comparing:', { sequence_id, emojis, answer: emojiSequence.answer });

  const isCorrect = emojis == emojiSequence.answer;
  const isLastAttempt = attemptsRemaining === 1;
  const isFailed = !isCorrect && isLastAttempt;

  const updatedSequence = await prisma.emojiSequence.update({
    where: {
      id: String(sequence_id),
    },
    data: {
      status: isCorrect
        ? EmojiSequenceStatus.COMPLETED
        : isFailed
        ? EmojiSequenceStatus.FAILED
        : EmojiSequenceStatus.PENDING,

      attempts: {
        increment: 1,
      },

      Account: {
        update: {
          totalSequences: {
            increment: 1,
          },

          ...(isCorrect
            ? {
                totalSequencesCompleted: {
                  increment: 1,
                },
              }
            : {}),

          ...(isFailed
            ? {
                totalSequencesFailed: {
                  increment: 1,
                },
              }
            : {}),
        },
      },
    },
  });

  let user: User | null = null;
  if (!account) {
    user = await prisma.user.update({
      where: {
        tel: emojiSequence.tel,
      },
      data: {
        ...(isCorrect
          ? {
              verified: true,
              completed: {
                increment: 1,
              },
            }
          : {}),

        attempts: {
          increment: 1,
        },
      },
    });
  }

  if (isCorrect) {
    let callback_url;
    if (emojiSequence.Account?.secret !== process.env.AUTHMOJI_SECRET) {
      callback_url = buildCallbackUrl(updatedSequence, emojiSequence.Account);
    } else if (user) {
      callback_url = new URL(getAppUrl());
      callback_url.pathname = '/dashboard';

      const token = signUserToken(user);

      setCookie(res, 'authmojiToken', token, {
        httpOnly: true,
        maxAge: expiresIn, // 7 days
        secure: process.env.NODE_ENV !== 'development',
        sameSite: 'lax',
        path: '/',
      });
    }

    return res.status(200).json({
      callback_url,
    });
  } else if (isFailed) {
    if (emojiSequence.Account?.secret !== process.env.AUTHMOJI_SECRET) {
      return res.status(200).json({
        callback_url: buildCallbackUrl(updatedSequence, emojiSequence.Account),
      });
    } else {
      return res.status(400).json(MAX_ATTEMPTS);
    }
  } else {
    const newAttemptsRemaining = attemptsRemaining - 1;
    res.status(400).json({
      ...INCORRECT_SEQUENCE,
      message: `Incorrect sequence. ${newAttemptsRemaining} attempt${newAttemptsRemaining === 1 ? '' : 's'} remaining`,
    });
  }
};

function buildCallbackUrl(emojiSequence: EmojiSequence, account: Account) {
  const protocol = process.env.NODE_ENV === 'development' ? 'http://' : 'https://';

  const callback_url = new URL(protocol + account.domain);
  callback_url.pathname = account.callbackUrl ?? '/callback';
  callback_url.searchParams.set('code', signSequenceToken(emojiSequence, account));

  return callback_url.href;
}
