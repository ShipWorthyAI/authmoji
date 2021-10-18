import Cors from 'cors';
import { NextApiRequest } from 'next';

import initMiddleware from './middleware';
import { getAppUrl } from './url';

export const initCorsMiddleware = (methods: string[]) =>
  initMiddleware(
    Cors({
      // Only allow requests with these methods
      methods,

      // Only allow our app URL
      origin: getAppUrl(),
      allowedHeaders: ['Content-Type', 'Authorization', 'Origin'],
      credentials: true,
      optionsSuccessStatus: 200,
    }),
  );

export const isSameOriginRequest = (req: NextApiRequest) =>
  ['same-origin', 'same-site'].includes(String(req.headers['sec-fetch-site'])) || getAppUrl() === req.headers.origin;
