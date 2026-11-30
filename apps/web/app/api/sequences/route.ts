import * as Sentry from "@sentry/nextjs";
import { and, eq, sql } from "drizzle-orm";
import { isValidPhoneNumber, parseDigits } from "libphonenumber-js/mobile";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { accounts, emojiSequences, EmojiSequenceStatus } from "@/db/schema";
import { getAccountBySecret, isAccountOverFreeLimit } from "@/lib/accounts";
import {
  createCorsPreflightResponse,
  getCorsHeaders,
  isSameOriginRequest,
} from "@/lib/cors";
import {
  ACCOUNT_NOT_FOUND,
  INTERNAL_ERROR,
  INVALID_API_KEY,
  INVALID_TEL,
  PAYMENT_REQUIRED,
} from "@/lib/errors";
import { getAPIKey } from "@/lib/jwt";
import { createEmojiSequence, getAttemptsRemaining } from "@/lib/sequences";
import { updateStripeUsage } from "@/lib/stripe";
import { sendMessage } from "@/lib/twilio";
import { getAppUrl } from "@/lib/url";
import type { CreateSequenceResponse } from "@/types/sequences";

const ALLOWED_METHODS = ["POST", "OPTIONS"];

export function OPTIONS(request: Request) {
  return createCorsPreflightResponse(request, ALLOWED_METHODS);
}

export async function POST(request: Request) {
  const corsHeaders = getCorsHeaders(request, ALLOWED_METHODS);
  const jsonResponse = (data: unknown, status: number) =>
    NextResponse.json(data, { status, headers: corsHeaders });

  try {
    let apiKey = getAPIKey(request);

    if (!apiKey) {
      if (isSameOriginRequest(request)) {
        // Default to root account if same-origin request
        apiKey = process.env.AUTHMOJI_SECRET ?? null;
      } else {
        return jsonResponse(INVALID_API_KEY, 401);
      }
    }

    if (!apiKey) {
      return jsonResponse(ACCOUNT_NOT_FOUND, 404);
    }

    const [account, body] = await Promise.all([
      getAccountBySecret(apiKey),
      (request.json() as Promise<unknown>).catch(() => null),
    ]);
    if (!account) {
      return jsonResponse(ACCOUNT_NOT_FOUND, 404);
    }

    if (
      !body ||
      typeof body !== "object" ||
      !("tel" in body) ||
      typeof body.tel !== "string" ||
      !body.tel
    ) {
      return jsonResponse(INVALID_TEL, 400);
    }

    // Validate the mobile number
    const tel = parseDigits(body.tel);
    if (!tel || !isValidPhoneNumber(`+${tel}`)) {
      console.log("Invalid tel:", tel);
      return jsonResponse(INVALID_TEL, 400);
    }

    const isInternalRequest = apiKey === process.env.AUTHMOJI_SECRET;
    if (!isInternalRequest && isAccountOverFreeLimit(account)) {
      console.log("Account is over their limit", account.id);
      return jsonResponse(PAYMENT_REQUIRED, 402);
    }

    console.log("Sequence started for account", account.id);

    await db
      .update(emojiSequences)
      .set({ status: EmojiSequenceStatus.FAILED })
      .where(
        and(
          eq(emojiSequences.tel, tel),
          eq(emojiSequences.accountId, account.id),
          eq(emojiSequences.status, EmojiSequenceStatus.PENDING)
        )
      );

    const newSequence = await createEmojiSequence(tel, account.id);

    const appUrl = new URL(getAppUrl());
    const appName = `@${appUrl.hostname}`;
    const answer = newSequence.answer.replace(/,/g, "");
    const messageRes = await sendMessage(
      tel,
      `${answer} is your Authmoji.\n\n${appName} #${answer}`
    );

    if (messageRes?.errorMessage) {
      console.error("Error sending message", messageRes);
      throw new Error(messageRes.errorMessage);
    }

    const [updatedAccount] = await db
      .update(accounts)
      .set({
        totalSequences: sql`${accounts.totalSequences} + 1`,
      })
      .where(eq(accounts.id, account.id))
      .returning();

    const maxFreeSequences = Number(process.env.MAX_FREE_SEQUENCES);
    const usageThreshold = Number(
      process.env.USAGE_THRESHOLD ?? process.env.USAGE_THREASHOLD
    );

    if (
      updatedAccount &&
      ((Number.isFinite(maxFreeSequences) &&
        updatedAccount.totalSequences === maxFreeSequences) ||
        (Number.isFinite(usageThreshold) &&
          usageThreshold > 0 &&
          updatedAccount.totalSequences % usageThreshold === 0))
    ) {
      console.log(
        "Account",
        updatedAccount.id,
        "has",
        updatedAccount.totalSequences,
        "sequences"
      );
      const billingTarget =
        account.subscription?.stripeCustomerId ??
        account.subscription?.stripeSubscriptionId ??
        account.stripeCustomerId;

      if (!isInternalRequest && account.subscription && billingTarget) {
        await updateStripeUsage(billingTarget);
      }
    }

    const responseSequence: CreateSequenceResponse = {
      sequence_id: newSequence.id,
      sequence: newSequence.sequence,
      attempts: newSequence.attempts,
      attempts_remaining: getAttemptsRemaining(newSequence),
      tel: newSequence.tel,
      status: newSequence.status,
    };

    return jsonResponse(responseSequence, 200);
  } catch (error) {
    Sentry.captureException(error);
    console.error("Error creating sequence", error);
    return jsonResponse(INTERNAL_ERROR, 500);
  }
}
