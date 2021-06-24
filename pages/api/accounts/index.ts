import { NextApiRequest, NextApiResponse } from 'next';

import { BAD_REQUEST, METHOD_NOT_ALLOWED, NOT_AUTHORIZED, NOT_FOUND, SUCCESS } from '../../../lib/errors';
import { AuthmojiToken, removeTokenCookie, verifyToken } from '../../../lib/jwt';
import prisma from '../../../lib/prisma';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const decodedToken = verifyToken(req);
  if (!decodedToken) {
    removeTokenCookie(res);
    res.status(401).json(NOT_AUTHORIZED);
  }

  if (req.method === 'GET') {
    return handleGET(req, res, decodedToken);
  } else if (req.method === 'POST') {
    return handlePOST(req, res, decodedToken);
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}

const handleGET = async (_req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const accounts = await prisma.account.findMany({ where: { ownerId: token.userId } });
  if (!accounts) {
    res.status(404).json(NOT_FOUND);
  }

  res.status(200).json(
    accounts.map(account => {
      return {
        id: account.id,
        name: account.name,
        email: token.email,
      };
    }),
  );
};

const handlePOST = async (req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const { email, name } = JSON.parse(req.body);

  if (!email) {
    return res.status(400).json({
      ...BAD_REQUEST,
      message: 'Email is required.',
    });
  }

  if (!name) {
    return res.status(400).json({
      ...BAD_REQUEST,
      message: 'Account name is required.',
    });
  }

  console.log(token);

  const user = await prisma.user.update({
    where: {
      id: token.userId,
    },
    data: {
      email,

      Account: {
        create: {
          name,
        },
      },
    },
  });
  console.log('Successfully created an account', user);

  return res.status(201).json(SUCCESS);
};
