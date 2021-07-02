import { NextApiRequest, NextApiResponse } from 'next';

import { INTERNAL_ERROR, METHOD_NOT_ALLOWED, NOT_AUTHORIZED, NOT_FOUND, SUCCESS } from '../../../lib/errors';
import { AuthmojiToken, removeTokenCookie, verifyTokenHeader } from '../../../lib/jwt';
import prisma from '../../../lib/prisma';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const decodedToken = verifyTokenHeader(req);
  if (!decodedToken) {
    removeTokenCookie(res);
    res.status(401).json(NOT_AUTHORIZED);
  }

  if (req.method === 'PUT') {
    return handlePUT(req, res, decodedToken);
  } else {
    res.setHeader('Allow', ['PUT']);
    res.status(405).json(METHOD_NOT_ALLOWED);
  }
}

const handlePUT = async (req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const { id } = req.query;

  const account = await prisma.account.findUnique({ where: { id } });
  console.log('account', id, account);

  if (!account || token.userId !== account.ownerId) {
    return res.status(404).json(NOT_FOUND);
  }

  const { name, domain, callbackUrl } = req.body;

  let data = {};
  if (name) {
    data['name'] = name;
  }

  if (domain) {
    // TODO: Sanitize callback domain
    data['domain'] = domain;
  }

  if (callbackUrl) {
    // TODO: Sanitize callback url
    data['callbackUrl'] = callbackUrl;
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
