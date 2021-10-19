import { EmojiSequenceStatus } from '@prisma/client';
import { isValidPhoneNumber, parseDigits } from 'libphonenumber-js/mobile';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAccountWithSubscription, isAccountOverFreeLimit } from '../../../lib/accounts';
import { initCorsMiddleware, isSameOriginRequest } from '../../../lib/cors';
import {
  ACCOUNT_NOT_FOUND,
  INVALID_API_KEY,
  INVALID_TEL,
  METHOD_NOT_ALLOWED,
  PAYMENT_REQUIRED,
  TOO_MANY_SEQUENCES,
} from '../../../lib/errors';
import { getAPIKey } from '../../../lib/jwt';
import prisma from '../../../lib/prisma';
import {
  createEmojiSequence,
  getAttemptsRemaining,
  getPendingEmojiSequenceForTel,
  isSequenceValid,
} from '../../../lib/sequences';
import { updateStripeUsage } from '../../../lib/stripe';
import { sendMessage } from '../../../lib/twilio';
import { getAppUrl } from '../../../lib/url';

// Initialize the cors middleware
const cors = initCorsMiddleware(['POST', 'OPTIONS']);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  await cors(req, res);

  if (req.method === 'POST') {
    return handlePOST(req, res);
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}

/**
 * Upsert sequence for a given tel
 */
const handlePOST = async (req: NextApiRequest, res: NextApiResponse) => {
  let apiKey = getAPIKey(req);

  if (!apiKey) {
    if (isSameOriginRequest(req)) {
      // Default to root account if same origin request
      apiKey = process.env.AUTHMOJI_SECRET;
    } else {
      res.status(401).json(INVALID_API_KEY);
      res.end();
      return;
    }
  }

  const account = await getAccountWithSubscription({ secret: apiKey });

  // Return if we can't find an account
  if (!account) {
    return res.status(404).json(ACCOUNT_NOT_FOUND);
  }

  if (!req.body || typeof req.body !== 'object' || !req.body.tel) {
    return res.status(400).json(INVALID_TEL);
  }

  // Validate the mobile number
  const { tel: phoneNumber } = req.body;
  const tel = parseDigits(phoneNumber);
  if (!tel || !isValidPhoneNumber(`+${tel}`)) {
    console.log('Invalid tel:', tel);
    return res.status(400).json(INVALID_TEL);
  }

  // Request is coming from us, so use the root account
  const isInternalRequest = apiKey === process.env.AUTHMOJI_SECRET;
  if (isInternalRequest) {
    const user = await prisma.user.upsert({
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

    // Prevent users from spamming us
    // TODO: should probably black list these IP addresses
    if (user && user.sequences >= Number(process.env.MAX_SEQUENCES)) {
      console.log('User is over their limit', user);
      return res.status(429).json(TOO_MANY_SEQUENCES);
    }

    console.log('Handling internal request for user', user);
  } else if (isAccountOverFreeLimit(account)) {
    // Check if account is over the free limit
    console.log('Account is over their limit', account);
    return res.status(402).json(PAYMENT_REQUIRED);
  }

  console.log('Sequence started for account', account);

  const existingSequence = await getPendingEmojiSequenceForTel(tel, account.id);
  if (isSequenceValid(existingSequence)) {
    console.log('Found existing sequence', existingSequence);
    // We already have a sequence, so let's use it instead of creating a new one
    const responseSequence: ServiceSequences.CreateSequenceResponse = {
      sequence_id: existingSequence.id,
      sequence: existingSequence.sequence,
      attempts: existingSequence.attempts,
      attempts_remaining: getAttemptsRemaining(existingSequence),
      tel: existingSequence.tel,
      status: existingSequence.status,
    };
    return res.status(200).json(responseSequence);
  } else if (existingSequence) {
    // TODO: Maybe promise all with the create call? Or could not await here?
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

  const appUrl = new URL(getAppUrl());
  const appName = `@${appUrl.hostname}`;
  const answer = newSequence.answer.replace(/,/g, '');
  const messageRes: any = await sendMessage(tel, `${answer} is your Authmoji sequence.\n\n${appName} #${answer}`);
  if (messageRes && 'errorMessage' in messageRes && messageRes.errorMessage) {
    console.log('Error sending message', messageRes);
    throw new Error(messageRes.errorMessage);
  }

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

  const responseSequence: ServiceSequences.CreateSequenceResponse = {
    sequence_id: newSequence.id,
    sequence: newSequence.sequence,
    attempts: newSequence.attempts,
    attempts_remaining: getAttemptsRemaining(newSequence),
    tel: newSequence.tel,
    status: newSequence.status,
  };
  res.status(200).json(responseSequence);
};
