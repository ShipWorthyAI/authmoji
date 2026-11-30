import { NextResponse } from "next/server";

import { getAppUrl } from "./url";

export const getCorsHeaders = (
  request: Request,
  methods: string[]
): Record<string, string> => {
  const origin = request.headers.get("origin");
  const appUrl = getAppUrl();

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": methods.join(", "),
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Credentials": "true",
    Vary: "Origin",
  };

  if (origin === appUrl) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
};

export const createCorsPreflightResponse = (
  request: Request,
  methods: string[]
): NextResponse => {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request, methods),
  });
};

export const isSameOriginRequest = (request: Request): boolean => {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "same-origin" || secFetchSite === "same-site") {
    return true;
  }

  const appUrl = getAppUrl();
  if (request.headers.get("origin") === appUrl) {
    return true;
  }

  const referer = request.headers.get("referer");
  if (!referer) {
    return false;
  }

  try {
    const refererUrl = new URL(referer);
    return refererUrl.origin === appUrl;
  } catch {
    return false;
  }
};
