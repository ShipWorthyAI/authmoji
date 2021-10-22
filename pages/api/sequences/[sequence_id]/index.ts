import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAccountBySecret } from '../../../../lib/accounts';
import { initCorsMiddleware, isSameOriginRequest } from '../../../../lib/cors';
import { ACCOUNT_NOT_FOUND, INVALID_API_KEY, METHOD_NOT_ALLOWED, SEQUENCE_NOT_FOUND } from '../../../../lib/errors';
import { getAPIKey } from '../../../../lib/jwt';
import { getAttemptsRemaining, getEmojiSequenceById } from '../../../../lib/sequences';

// Initialize the cors middleware
const cors = initCorsMiddleware(['GET', 'OPTIONS']);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  await cors(req, res);

  if (req.method === 'GET') {
    return GetSequence(req, res);
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}

export default withSentry(handler);

const GetSequence = async (req: NextApiRequest, res: NextApiResponse) => {
  const apiKey = getAPIKey(req);

  if (apiKey || !isSameOriginRequest(req)) {
    // Validate API key for external requests
    if (!apiKey) {
      console.log('Invalid API key', JSON.stringify(req.headers, null, 2));
      res.status(401).json(INVALID_API_KEY);
      res.end();
      return;
    }

    const account = await getAccountBySecret(apiKey);
    if (!account) {
      res.status(404).json(ACCOUNT_NOT_FOUND);
      res.end();
      return;
    }
  }

  const { sequence_id } = req.query;

  const emojiSequence = await getEmojiSequenceById(String(sequence_id));
  if (!emojiSequence) {
    res.status(404).json(SEQUENCE_NOT_FOUND);
    res.end();
    return;
  }

  const responseSequence: ServiceSequences.GetSequenceResponse = {
    sequence_id: emojiSequence.id,
    sequence: emojiSequence.sequence,
    attempts: emojiSequence.attempts,
    attempts_remaining: getAttemptsRemaining(emojiSequence),
    tel: emojiSequence.tel,
    status: emojiSequence.status,
  };
  res.status(200).json(responseSequence);
};
