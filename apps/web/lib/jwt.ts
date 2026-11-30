import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import type { Account, User } from "@/db/schema";

import { getAppUrl } from "./url";

export const JWT_TOKEN_NAME = process.env.JWT_TOKEN_NAME || "authmojiToken";

export const AUTH_COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

export type AuthmojiToken = {
  userId: number;
  tel: string;
  email?: string | null;
};

const encoder = new TextEncoder();

function getJwtSecret(): Uint8Array | null {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return null;
  }
  return encoder.encode(secret);
}

export const verifyToken = async (
  token: string
): Promise<AuthmojiToken | null> => {
  if (!token) return null;

  const secret = getJwtSecret();
  if (!secret) {
    console.error("lib/jwt/verifyToken missing JWT_SECRET");
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: getAppUrl(),
    });

    if (typeof payload.userId !== "number" || typeof payload.tel !== "string") {
      console.log("lib/jwt/verifyToken malformed token payload", payload);
      return null;
    }

    return {
      userId: payload.userId,
      tel: payload.tel,
      email: typeof payload.email === "string" ? payload.email : null,
    };
  } catch (error) {
    console.log("lib/jwt/verifyToken error", error);
    return null;
  }
};

export const verifyTokenHeader = async (
  request: Request
): Promise<AuthmojiToken | null> => {
  const authorization = request.headers.get("authorization");
  if (!authorization) return null;

  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return null;
  }

  return verifyToken(token);
};

export const verifyTokenCookie = async (): Promise<{
  token: string;
  payload: AuthmojiToken;
} | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(JWT_TOKEN_NAME)?.value;
  if (!token) return null;

  const payload = await verifyToken(token);
  if (!payload) return null;

  return { token, payload };
};

export const signUserToken = async (
  user: Pick<User, "id" | "tel" | "email">
): Promise<string> => {
  const secret = getJwtSecret();
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not set");
  }

  return new SignJWT({
    userId: user.id,
    tel: user.tel,
    email: user.email ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(getAppUrl())
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
};

export const signSequenceToken = async (
  account: Pick<Account, "id" | "secret">,
  sequence: { status: string; sequence_id: string; tel: string }
): Promise<string> => {
  return new SignJWT({
    status: sequence.status,
    sequence_id: sequence.sequence_id,
    tel: sequence.tel,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(getAppUrl())
    .setAudience(account.id)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(encoder.encode(account.secret));
};

export const setAuthCookie = (response: NextResponse, token: string): void => {
  response.cookies.set(JWT_TOKEN_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV !== "development",
  });
};

export const clearAuthCookie = (response: NextResponse): void => {
  response.cookies.set(JWT_TOKEN_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV !== "development",
  });
};

export function getAPIKey(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  if (authorization && !authorization.startsWith("Bearer")) {
    return authorization;
  }

  return null;
}
