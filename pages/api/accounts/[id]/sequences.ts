import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';

import { NOT_AUTHORIZED, SEQUENCE_NOT_FOUND } from '../../../../lib/errors';
import { removeTokenCookie, verifyTokenHeader } from '../../../../lib/jwt';
import prisma from '../../../../lib/prisma';

const sequences = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method === 'GET') {
    const decodedToken = verifyTokenHeader(req);
    if (!decodedToken) {
      removeTokenCookie(res);
      res.status(401).json(NOT_AUTHORIZED);
    }

    const { id } = req.query;

    const account = await prisma.account.findUnique({ where: { id: id.toString() } });
    if (!account || account.ownerId !== decodedToken.userId) {
      return res.status(404).json(SEQUENCE_NOT_FOUND);
    }

    const emojiSequences = await prisma.emojiSequence.findMany({ where: { accountId: account.id } });

    res.status(200).json(
      emojiSequences.map(emojiSequence => ({
        id: emojiSequence.id,
        tel: emojiSequence.tel,
        attempts: emojiSequence.attempts,
        status: emojiSequence.status,
        updatedAt: String(emojiSequence.updatedAt),
      })),
    );
  } else {
    res.setHeader('Allow', 'GET');
    res.status(405).end('Method Not Allowed');
  }
};

export default withSentry(sequences);
