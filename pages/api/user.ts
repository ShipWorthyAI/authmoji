import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';

import { METHOD_NOT_ALLOWED, NOT_AUTHORIZED } from '../../lib/errors';
import { AuthmojiToken, removeTokenCookie, verifyTokenHeader } from '../../lib/jwt';
import prisma from '../../lib/prisma';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const decodedToken = verifyTokenHeader(req);
  if (!decodedToken) {
    removeTokenCookie(res);
    res.status(401).json(NOT_AUTHORIZED);
  }

  if (req.method === 'GET') {
    return GetUser(req, res, decodedToken);
  } else {
    res.setHeader('Allow', ['GET']);
    res.status(405).json(METHOD_NOT_ALLOWED);
  }
}

const GetUser = async (_req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const user = await prisma.user.findUnique({ where: { id: token.userId } });
  if (!user || !token.userId) {
    removeTokenCookie(res);
    return res.status(401).json(NOT_AUTHORIZED);
  }

  return res.status(200).json({
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    tel: user.tel,
  });
};

export default withSentry(handler);
