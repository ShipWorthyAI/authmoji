import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';
import * as URI from 'urijs';

import { ACCOUNT_NOT_FOUND, INTERNAL_ERROR, METHOD_NOT_ALLOWED, NOT_AUTHORIZED, SUCCESS } from '../../../../lib/errors';
import { AuthmojiToken, removeTokenCookie, verifyTokenHeader } from '../../../../lib/jwt';
import prisma from '../../../../lib/prisma';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const decodedToken = verifyTokenHeader(req);
  if (!decodedToken) {
    removeTokenCookie(res);
    return res.status(401).json(NOT_AUTHORIZED);
  }

  if (req.method === 'GET') {
    return GetAccount(req, res, decodedToken);
  } else if (req.method === 'PUT') {
    return UpdateAccount(req, res, decodedToken);
  } else {
    res.setHeader('Allow', ['GET', 'PUT']);
    res.status(405).json(METHOD_NOT_ALLOWED);
  }
}

export default withSentry(handler);

const GetAccount = async (req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const { id } = req.query;

  const account = await prisma.account.findUnique({ where: { id: id.toString() } });
  if (!account || token.userId !== account.ownerId) {
    res.status(404).json(ACCOUNT_NOT_FOUND);
  }

  res.status(200).json({
    id: account.id,
    name: account.name,
    domain: account.domain,
    callbackUrl: account.callbackUrl,
  });
};

const UpdateAccount = async (req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const { id } = req.query;

  const account = await prisma.account.findUnique({ where: { id: id.toString() } });
  if (!account || token.userId !== account.ownerId) {
    return res.status(404).json(ACCOUNT_NOT_FOUND);
  }

  const { name, callbackUrl } = req.body;

  let data = {};
  if (name) {
    data['name'] = name;
  }

  if (callbackUrl) {
    data['callbackUrl'] = new URI.default(callbackUrl).normalizePathname().pathname();
  }

  try {
    await prisma.account.update({
      where: {
        id: account.id,
      },
      data,
    });

    return res.status(200).json(SUCCESS);
  } catch (error) {
    console.log('Error updating account', account, error);
    return res.status(500).json(INTERNAL_ERROR);
  }
};
