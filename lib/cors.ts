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
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    }),
  );

export const isSameOriginRequest = (req: NextApiRequest) => {
  if (['same-origin', 'same-site'].includes(String(req.headers['sec-fetch-site']))) return true;

  const appUrl = getAppUrl();
  if (req.headers.origin === appUrl) return true;

  const referer = req.headers.referer;
  if (!referer) return false;

  const refererUrl = new URL(referer);
  return refererUrl.origin === appUrl;
};
