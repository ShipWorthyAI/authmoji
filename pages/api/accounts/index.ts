import { Prisma } from '@prisma/client';
import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';
import * as URI from 'urijs';

import {
  BAD_REQUEST,
  INTERNAL_ERROR,
  METHOD_NOT_ALLOWED,
  NOT_AUTHORIZED,
  SEQUENCE_NOT_FOUND,
  SUCCESS,
} from '../../../lib/errors';
import { AuthmojiToken, removeTokenCookie, verifyTokenHeader } from '../../../lib/jwt';
import prisma from '../../../lib/prisma';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const decodedToken = verifyTokenHeader(req);
  if (!decodedToken) {
    removeTokenCookie(res);
    res.status(401).json(NOT_AUTHORIZED);
  }

  if (req.method === 'GET') {
    return ListAccounts(req, res, decodedToken);
  } else if (req.method === 'POST') {
    return CreateAccount(req, res, decodedToken);
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).json(METHOD_NOT_ALLOWED);
    res.end();
  }
}

export default withSentry(handler);

const ListAccounts = async (_req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const accounts = await prisma.account.findMany({
    where: { ownerId: token.userId },
    orderBy: {
      name: 'asc',
    },
  });
  if (!accounts) {
    res.status(404).json(SEQUENCE_NOT_FOUND);
  }

  res.status(200).json(
    accounts.map(account => {
      return {
        id: account.id,
        name: account.name,
        domain: account.domain,
        callbackUrl: account.callbackUrl,
      };
    }),
  );
};

const CreateAccount = async (req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const { email, name, domain } = JSON.parse(req.body);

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

  if (!domain) {
    return res.status(400).json({
      ...BAD_REQUEST,
      message: 'Website domain is required.',
    });
  }

  let parsedHost;
  try {
    parsedHost = new URI.default(domain.startsWith('http') ? domain : `http://${domain}`)
      .preventInvalidHostname(true)
      .authority();
  } catch (e) {
    return res.status(400).json({
      ...BAD_REQUEST,
      message: 'Website domain must be a valid hostname.',
    });
  }

  if (!parsedHost) {
    return res.status(400).json({
      ...BAD_REQUEST,
      message: 'Website domain is required.',
    });
  }

  try {
    await prisma.user.update({
      where: {
        id: token.userId,
      },
      data: {
        email,
      },
    });
  } catch (error) {
    console.log('Error creating account', { error, body: req.body });

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        return res.status(400).json({ ...BAD_REQUEST, message: 'This email has already been claimed.' });
      }
    }

    return res.status(500).json(INTERNAL_ERROR);
  }

  try {
    const account = await prisma.account.create({
      data: {
        name,
        domain: parsedHost,
        ownerId: token.userId,
      },
    });

    console.log('Successfully created an account', { user: token.userId, email, account });

    return res.status(201).json(SUCCESS);
  } catch (error) {
    console.log('Error creating account', { error, body: req.body });

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        return res.status(400).json({ ...BAD_REQUEST, message: 'This domain has already been claimed.' });
      }
    }

    return res.status(500).json(INTERNAL_ERROR);
  }
};
