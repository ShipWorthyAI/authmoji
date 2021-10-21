import { Account, EmojiSequence, User } from '@prisma/client';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { GetServerSidePropsContext, NextApiRequest, NextApiResponse, NextPageContext } from 'next';

import { setCookie } from './cookie';
import { getAppUrl } from './url';

export const JWT_TOKEN_NAME = process.env.JWT_TOKEN_NAME || 'authmojiToken';

export type AuthmojiToken = {
  userId: number;
  tel: string;
  email?: string;
} & JwtPayload;

export const expiresIn = 7 * 24 * 60 * 60 * 1000; // 7 days;

export const verifyTokenHeader = (req: NextApiRequest): AuthmojiToken | null => {
  return verifyToken(req.headers.authorization?.split(' ')[1]);
};

export const verifyTokenCookie = (context: GetServerSidePropsContext): AuthmojiToken | null => {
  const token = context.req.cookies[JWT_TOKEN_NAME];

  const decodedToken = verifyToken(token);
  if (!decodedToken) {
    removeTokenCookie(context.res);

    return null;
  }

  return decodedToken;
};

export const verifyToken = (token?: string): AuthmojiToken | null => {
  if (!token) return null;

  try {
    const decodedToken = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: getAppUrl(),
    });
    if (typeof decodedToken === 'string') {
      // Malformed token
      console.log('lib/jwt/verifyToken malformed token', decodedToken);
      return null;
    }

    return decodedToken as AuthmojiToken;
  } catch (error) {
    console.log('lib/jwt/verifyToken error', error);
    return null;
  }
};

export const signUserToken = (user: User) => {
  return jwt.sign(
    {
      userId: user.id,
      tel: user.tel,
      email: user.email,
    },
    process.env.JWT_SECRET,
    {
      issuer: getAppUrl(),
      subject: `${user.id}`,
      expiresIn, // 7 days
    },
  );
};

export const signSequenceToken = (emojiSequence: EmojiSequence, account: Account) => {
  return jwt.sign(
    {
      status: emojiSequence.status,
      sequence_id: emojiSequence.id,
      tel: emojiSequence.tel,
    },
    account.secret,
    {
      issuer: getAppUrl(),
      audience: account.id,
      expiresIn: 60 * 5, // 5 minutes
      algorithm: 'HS256',
    },
  );
};

export const setTokenCookie = (res: NextApiResponse, token: string) => {
  setCookie(res, JWT_TOKEN_NAME, token, {
    httpOnly: true,
    maxAge: expiresIn, // 7 days
    secure: process.env.NODE_ENV !== 'development',
    sameSite: 'lax',
    path: '/',
  });
};

export const removeTokenCookie = (res: NextApiResponse | NextPageContext['res']) => {
  setCookie(res, JWT_TOKEN_NAME, '', {
    httpOnly: true,
    maxAge: -1, // Expire immediately
    secure: process.env.NODE_ENV !== 'development',
    sameSite: 'lax',
    path: '/',
  });
};

export function getAPIKey(req: NextApiRequest): string | null {
  if (req.headers.authorization && !req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization;
  }

  return null;
}
