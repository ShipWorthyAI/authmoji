import { NextApiRequest, NextApiResponse } from 'next';

import { METHOD_NOT_ALLOWED } from '../../../lib/errors';

export default async function handler(_req: NextApiRequest, res: NextApiResponse) {
  res.status(405).json(METHOD_NOT_ALLOWED);
  res.end();
}
