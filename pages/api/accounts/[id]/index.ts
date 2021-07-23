import { NextApiRequest, NextApiResponse } from 'next';

import { INTERNAL_ERROR, METHOD_NOT_ALLOWED, NOT_AUTHORIZED, NOT_FOUND, SUCCESS } from '../../../../lib/errors';
import { AuthmojiToken, removeTokenCookie, verifyTokenHeader } from '../../../../lib/jwt';
import prisma from '../../../../lib/prisma';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const decodedToken = verifyTokenHeader(req);
  if (!decodedToken) {
    removeTokenCookie(res);
    return res.status(401).json(NOT_AUTHORIZED);
  }

  if (req.method === 'GET') {
    return handleGET(req, res, decodedToken);
  } else if (req.method === 'PUT') {
    return handlePUT(req, res, decodedToken);
  } else {
    res.setHeader('Allow', ['GET', 'PUT']);
    res.status(405).json(METHOD_NOT_ALLOWED);
  }
}

const handleGET = async (_req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const account = await prisma.account.findFirst({ where: { ownerId: token.userId } });
  if (!account) {
    res.status(404).json(NOT_FOUND);
  }

  res.status(200).json({
    id: account.id,
    name: account.name,
    domain: account.domain,
    callbackUrl: account.callbackUrl,
  });
};

const handlePUT = async (req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const { id } = req.query;

  const account = await prisma.account.findUnique({ where: { id: id.toString() } });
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
