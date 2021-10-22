import { withSentry } from '@sentry/nextjs';
import { NextApiRequest, NextApiResponse } from 'next';

import { INTERNAL_ERROR, METHOD_NOT_ALLOWED, NOT_AUTHORIZED, SEQUENCE_NOT_FOUND, SUCCESS } from '../../../lib/errors';
import { AuthmojiToken, removeTokenCookie, verifyTokenHeader } from '../../../lib/jwt';
import prisma from '../../../lib/prisma';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const decodedToken = verifyTokenHeader(req);
  if (!decodedToken) {
    removeTokenCookie(res);
    res.status(401).json(NOT_AUTHORIZED);
  }

  if (req.method === 'PUT') {
    return UpdateUser(req, res, decodedToken);
  } else {
    res.setHeader('Allow', ['PUT']);
    res.status(405).json(METHOD_NOT_ALLOWED);
  }
}

export default withSentry(handler);

const UpdateUser = async (req: NextApiRequest, res: NextApiResponse, token: AuthmojiToken) => {
  const { id } = req.query;

  if (String(token.userId) !== id.toString()) {
    return res.status(404).json(SEQUENCE_NOT_FOUND);
  }

  const user = await prisma.user.findUnique({ where: { id: token.userId } });
  if (!user) {
    return res.status(404).json(SEQUENCE_NOT_FOUND);
  }

  const { name, email } = req.body;

  let data = {};
  if (name) {
    data['name'] = name;
  }

  if (email) {
    // TODO: Sanitize email
    data['email'] = email;
  }

  try {
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data,
    });

    return res.status(200).json(SUCCESS);
  } catch (error) {
    console.log('Error updating user', user.id, error);
    return res.status(500).json(INTERNAL_ERROR);
  }
};
