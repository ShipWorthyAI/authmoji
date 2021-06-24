import { NextApiRequest, NextApiResponse } from 'next';

import { METHOD_NOT_ALLOWED, SUCCESS } from '../../lib/errors';
import { removeTokenCookie } from '../../lib/jwt';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    removeTokenCookie(res);
    res.status(200).json(SUCCESS);
  } else {
    res.status(405).json(METHOD_NOT_ALLOWED);
  }

  res.end();
}
