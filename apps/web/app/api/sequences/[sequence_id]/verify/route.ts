import { eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import {
  type Account,
  accounts,
  type EmojiSequence,
  emojiSequences,
  EmojiSequenceStatus,
  type User,
  users,
} from "@/db/schema";
import { getAccountBySecret } from "@/lib/accounts";
import {
  createCorsPreflightResponse,
  getCorsHeaders,
  isSameOriginRequest,
} from "@/lib/cors";
import {
  ACCOUNT_NOT_FOUND,
  BAD_REQUEST,
  INCORRECT_SEQUENCE,
  INVALID_API_KEY,
  MAX_ATTEMPTS,
  SEQUENCE_NOT_FOUND,
} from "@/lib/errors";
import {
  getAPIKey,
  setAuthCookie,
  signSequenceToken,
  signUserToken,
} from "@/lib/jwt";
import { getAttemptsRemaining, getEmojiSequenceById } from "@/lib/sequences";
import { getAppUrl } from "@/lib/url";

const ALLOWED_METHODS = ["PUT", "OPTIONS"];

export function OPTIONS(request: Request) {
  return createCorsPreflightResponse(request, ALLOWED_METHODS);
}

export async function PUT(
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
  const [apiAccount, emojiSequence] = await Promise.all([
    needsApiKeyCheck && apiKey ? getAccountBySecret(apiKey) : null,
    getEmojiSequenceById(sequence_id),
  ]);

  if (needsApiKeyCheck && !apiAccount) {
    return NextResponse.json(ACCOUNT_NOT_FOUND, {
      status: 404,
      headers: corsHeaders,
    });
  }
  if (
    !emojiSequence ||
    emojiSequence.status === EmojiSequenceStatus.COMPLETED
  ) {
    return NextResponse.json(SEQUENCE_NOT_FOUND, {
      status: 404,
      headers: corsHeaders,
    });
  }

  const attemptsRemaining = getAttemptsRemaining(emojiSequence);
  if (attemptsRemaining <= 0) {
    console.log("Already at max attempts:", sequence_id);
    return NextResponse.json(MAX_ATTEMPTS, {
      status: 400,
      headers: corsHeaders,
    });
  }

  let body: { emojis?: unknown };
  try {
    body = (await request.json()) as { emojis?: unknown };
  } catch {
    return NextResponse.json(BAD_REQUEST, {
      status: 400,
      headers: corsHeaders,
    });
  }

  const emojis = typeof body.emojis === "string" ? body.emojis : "";
  console.log("Comparing:", {
    sequence_id,
    emojis,
    answer: emojiSequence.answer,
  });

  const isCorrect = emojis === emojiSequence.answer;
  const isLastAttempt = attemptsRemaining === 1;
  const isFailed = !isCorrect && isLastAttempt;
  const nextStatus = isCorrect
    ? EmojiSequenceStatus.COMPLETED
    : isFailed
      ? EmojiSequenceStatus.FAILED
      : EmojiSequenceStatus.PENDING;

  const updateSequencePromise = db
    .update(emojiSequences)
    .set({
      status: nextStatus,
      attempts: sql`${emojiSequences.attempts} + 1`,
    })
    .where(eq(emojiSequences.id, sequence_id))
    .returning();

  const updateAccountPromise =
    emojiSequence.accountId && (isCorrect || isFailed)
      ? db
          .update(accounts)
          .set(
            isCorrect
              ? {
                  totalSequencesCompleted: sql`${accounts.totalSequencesCompleted} + 1`,
                }
              : {
                  totalSequencesFailed: sql`${accounts.totalSequencesFailed} + 1`,
                }
          )
          .where(eq(accounts.id, emojiSequence.accountId))
      : Promise.resolve();

  const updateUserPromise: Promise<User[]> = !apiAccount
    ? db
        .update(users)
        .set({
          attempts: sql`${users.attempts} + 1`,
          ...(isCorrect
            ? {
                verified: true,
                completed: sql`${users.completed} + 1`,
              }
            : {}),
        })
        .where(eq(users.tel, emojiSequence.tel))
        .returning()
    : Promise.resolve([]);

  const [[updatedSequence], , updatedUsers] = await Promise.all([
    updateSequencePromise,
    updateAccountPromise,
    updateUserPromise,
  ]);

  if (!updatedSequence) {
    return NextResponse.json(SEQUENCE_NOT_FOUND, {
      status: 404,
      headers: corsHeaders,
    });
  }

  const user = updatedUsers[0] ?? null;
  const sequenceAccount = emojiSequence.account;

  if (isCorrect) {
    let callback_url: string | undefined;
    let userToken: string | null = null;

    if (
      sequenceAccount &&
      sequenceAccount.secret !== process.env.AUTHMOJI_SECRET
    ) {
      callback_url = await buildCallbackUrl(sequenceAccount, updatedSequence);
    } else if (user) {
      const dashboardUrl = new URL(getAppUrl());
      dashboardUrl.pathname = "/dashboard";
      callback_url = dashboardUrl.href;
      userToken = await signUserToken(user);
    }

    const response = NextResponse.json(
      { callback_url },
      { status: 200, headers: corsHeaders }
    );

    if (userToken) {
      setAuthCookie(response, userToken);
    }

    return response;
  }

  if (isFailed) {
    if (
      sequenceAccount &&
      sequenceAccount.secret !== process.env.AUTHMOJI_SECRET
    ) {
      const callback_url = await buildCallbackUrl(
        sequenceAccount,
        updatedSequence
      );
      return NextResponse.json(
        { callback_url },
        { status: 200, headers: corsHeaders }
      );
    }

    return NextResponse.json(MAX_ATTEMPTS, {
      status: 400,
      headers: corsHeaders,
    });
  }

  const newAttemptsRemaining = attemptsRemaining - 1;
  return NextResponse.json(
    {
      ...INCORRECT_SEQUENCE,
      message: `Incorrect sequence. ${newAttemptsRemaining} attempt${newAttemptsRemaining === 1 ? "" : "s"} remaining`,
    },
    { status: 400, headers: corsHeaders }
  );
}

async function buildCallbackUrl(
  account: Account,
  emojiSequence: EmojiSequence
): Promise<string> {
  const protocol =
    process.env.NODE_ENV === "development" ? "http://" : "https://";

  const callbackUrl = new URL(`${protocol}${account.domain}`);
  callbackUrl.pathname = account.callbackUrl ?? "/callback";
  const code = await signSequenceToken(account, {
    status: emojiSequence.status,
    sequence_id: emojiSequence.id,
    tel: emojiSequence.tel,
  });
  callbackUrl.searchParams.set("code", code);

  return callbackUrl.href;
}
