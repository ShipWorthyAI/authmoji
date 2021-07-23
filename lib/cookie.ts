import { CookieSerializeOptions, serialize } from 'cookie';
import { NextApiResponse, NextPageContext } from 'next';

/**
 * This sets `cookie` using the `res` object
 */

export const setCookie = (
  res: NextApiResponse | NextPageContext['res'],
  name: string,
  value: unknown,
  options: CookieSerializeOptions = {},
) => {
  const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);

  if ('maxAge' in options) {
    options.expires = new Date(Date.now() + options.maxAge);
    options.maxAge /= 1000;
  }

  res.setHeader('Set-Cookie', serialize(name, String(stringValue), options));
};
