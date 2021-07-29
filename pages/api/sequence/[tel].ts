import { EmojiSequenceStatus } from '@prisma/client';
import { isValidPhoneNumber, parseDigits } from 'libphonenumber-js/mobile';
import { NextApiRequest, NextApiResponse } from 'next';

import { AccountWithSubscription, getAccountWithSubscription } from '../../../lib/accounts';
import { generateEmojis } from '../../../lib/emojis';
import { getAttemptsRemaining, isSequenceValid } from '../../../lib/emojiSequence';
import {
  INVALID_API_KEY,
  INVALID_TEL,
  METHOD_NOT_ALLOWED,
  PAYMENT_REQUIRED,
  TOO_MANY_SEQUENCES,
} from '../../../lib/errors';
import prisma from '../../../lib/prisma';
import { shuffle } from '../../../lib/shuffle';
import { updateStripeUsage } from '../../../lib/stripe';
import { sendMessage } from '../../../lib/twilio';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    return handlePOST(req, res);
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}

function getAPIKey(req: NextApiRequest): string | null {
  if (req.headers.authorization && !req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization;
  }

  return null;
}

function getEmojiSequence(tel: string, accountId?: string) {
  let where;

  if (accountId) {
    where = {
      tel,
      accountId,
      status: EmojiSequenceStatus.PENDING,
    };
  } else {
    where = {
      tel,
      status: EmojiSequenceStatus.PENDING,
    };
  }

  return prisma.emojiSequence.findFirst({
    where,

    orderBy: {
      createdAt: 'desc',
    },
  });
}

function createEmojiSequence(tel: string, accountId?: string) {
  // Generate emojis
  const emojis = generateEmojis(Number(process.env.SEQUENCE_LENGTH));

  // Use first emojis as the answer
  const answer_length = Number(process.env.ANSWER_LENGTH);
  const answer = emojis.slice(0, answer_length).join(',');

  // Reshuffle emojis to randomize the sequence order
  const sequence = shuffle(emojis).join(',');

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

function isAccountOverFreeLimit(account: AccountWithSubscription) {
  if (account.stripeCustomerId && account.Subscription?.status !== 'canceled') {
    return false;
  }

  // TODO: should we reset this check every month? Should we flag the account then they're over?
  return account.totalSequences >= Number(process.env.MAX_FREE_SEQUENCES);
}

/**
 * Upsert sequence for a given tel
 */
const handlePOST = async (req: NextApiRequest, res: NextApiResponse) => {
  const apiKey = getAPIKey(req);
  console.log('Handling request for api key', apiKey);

  // TODO: Handle internal requests
  // if (!apiKey) {
  //   return res.status(401).json(NOT_AUTHORIZED);
  // }

  // Get number param
  const { tel: phoneNumber } = req.query;
  const tel = parseDigits(typeof phoneNumber === 'string' ? phoneNumber : phoneNumber.join());
  if (!tel || !isValidPhoneNumber(`+${tel}`)) {
    console.log('Invalid tel:', tel);
    return res.status(400).json(INVALID_TEL);
  }

  // TODO: need to figure out how to handle internal requests instead of allowing no api key
  // Request is coming from us, so don't set accountId
  const isInternalRequest = apiKey === process.env.AUTHMOJI_SECRET || !apiKey;

  let account: AccountWithSubscription;

  if (isInternalRequest) {
    const user = await prisma.user.findUnique({
      where: {
        tel,
      },
    });

    // Prevent users from spamming us
    // TODO: should probably black list these IP addresses
    if (user && user.sequences >= Number(process.env.MAX_SEQUENCES)) {
      console.log('User is over their limit', user);
      return res.status(429).json(TOO_MANY_SEQUENCES);
    }

    console.log('Handling internal request for user', user);
  } else {
    account = await getAccountWithSubscription({ secret: apiKey });

    // Return if we can't find an account
    if (!account) {
      return res.status(401).json(INVALID_API_KEY);
    }

    // Check if account is over the free limit
    if (isAccountOverFreeLimit(account)) {
      console.log('Account is over their limit', account);
      return res.status(402).json(PAYMENT_REQUIRED);
    }

    console.log('Sequence started for account', account);
  }

  const existingSequence = await getEmojiSequence(tel, account?.id);
  if (isSequenceValid(existingSequence)) {
    console.log('Found existing sequence', existingSequence);
    // We already have a sequence, so let's use it instead of creating a new one
    return res.status(200).json({
      sequenceId: existingSequence.id,
      sequence: existingSequence.sequence,
      answerLength: existingSequence.answer_length,
      attempts: existingSequence.attempts,
      attemptsRemaining: getAttemptsRemaining(existingSequence),
      tel: existingSequence.tel,
    });
  } else if (existingSequence) {
    // Set the existing sequence to failed
    await prisma.emojiSequence.update({
      where: {
        id: existingSequence.id,
      },
      data: {
        status: EmojiSequenceStatus.FAILED,
      },
    });
  }

  const newSequence = await createEmojiSequence(tel, account?.id);
  console.log('Created a new sequence', newSequence);

  console.log('Sending text message:', tel);

  const messageRes: any = await sendMessage(tel, `Your Authmoji sequence:\n${newSequence.answer.replace(/,/g, '')}`);
  if (messageRes && 'errorMessage' in messageRes && messageRes.errorMessage) {
    console.log('Error sending message', messageRes.errorMessage);
  }

  if (isInternalRequest) {
    // Update the user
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
  } else {
    // Update the account
    const updatedAccount = await prisma.account.update({
      where: {
        id: account.id,
      },
      data: {
        totalSequences: {
          increment: 1,
        },
      },
    });

    // Update usage in stripe if we're at the free limit, or we're at the usage threadhold
    if (
      updatedAccount.totalSequences === Number(process.env.MAX_FREE_SEQUENCES) ||
      updatedAccount.totalSequences % Number(process.env.USAGE_THREASHOLD) === 0
    ) {
      console.log('Account', updatedAccount.id, 'has', updatedAccount.totalSequences, 'sequences');
      if (account.stripeCustomerId && account.Subscription.id) {
        // TODO: Pull this into a worker queue
        await updateStripeUsage(account.Subscription.id);
      }
    }
  }

  // Return emojis to client
  res.status(200).json({
    sequenceId: newSequence.id,
    sequence: newSequence.sequence,
    answerLength: newSequence.answer_length,
    attempts: newSequence.attempts,
    attemptsRemaining: getAttemptsRemaining(newSequence),
    tel: newSequence.tel,
  });
};
