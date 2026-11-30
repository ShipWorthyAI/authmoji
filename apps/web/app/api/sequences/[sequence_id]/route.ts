import { NextResponse } from "next/server";

import { getAccountBySecret } from "@/lib/accounts";
import {
  createCorsPreflightResponse,
  getCorsHeaders,
  isSameOriginRequest,
} from "@/lib/cors";
import {
  ACCOUNT_NOT_FOUND,
  INVALID_API_KEY,
  SEQUENCE_NOT_FOUND,
} from "@/lib/errors";
import { getAPIKey } from "@/lib/jwt";
import { getAttemptsRemaining, getEmojiSequenceById } from "@/lib/sequences";
import type { GetSequenceResponse } from "@/types/sequences";

const ALLOWED_METHODS = ["GET", "OPTIONS"];

export function OPTIONS(request: Request) {
  return createCorsPreflightResponse(request, ALLOWED_METHODS);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ sequence_id: string }> }
) {
  const corsHeaders = getCorsHeaders(request, ALLOWED_METHODS);
  const apiKey = getAPIKey(request);
  const needsApiKeyCheck = Boolean(apiKey || !isSameOriginRequest(request));

  if (needsApiKeyCheck && !apiKey) {
    return NextResponse.json(INVALID_API_KEY, {
      status: 401,
      headers: corsHeaders,
    });
  }

  const { sequence_id } = await context.params;
  const [account, emojiSequence] = await Promise.all([
    needsApiKeyCheck && apiKey ? getAccountBySecret(apiKey) : null,
    getEmojiSequenceById(sequence_id),
  ]);

  if (needsApiKeyCheck && !account) {
    return NextResponse.json(ACCOUNT_NOT_FOUND, {
      status: 404,
      headers: corsHeaders,
    });
  }

  if (!emojiSequence) {
    return NextResponse.json(SEQUENCE_NOT_FOUND, {
      status: 404,
      headers: corsHeaders,
    });
  }

  const responseSequence: GetSequenceResponse = {
    sequence_id: emojiSequence.id,
    sequence: emojiSequence.sequence,
    attempts: emojiSequence.attempts,
    attempts_remaining: getAttemptsRemaining(emojiSequence),
    tel: emojiSequence.tel,
    status: emojiSequence.status,
  };

  return NextResponse.json(responseSequence, {
    status: 200,
    headers: corsHeaders,
  });
}
