import { NextResponse } from "next/server";

import { getAccountById } from "@/lib/accounts";
import { getRequestSession } from "@/lib/auth";
import {
  ACCOUNT_NOT_FOUND,
  INTERNAL_ERROR,
  NOT_AUTHORIZED,
} from "@/lib/errors";
import { getAccountInvoices } from "@/lib/stripe";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getRequestSession(request);
  if (!session) {
    return NextResponse.json(NOT_AUTHORIZED, { status: 401 });
  }

  const { id } = await context.params;
  const account = await getAccountById(id);

  if (!account || account.ownerId !== session.user.id) {
    return NextResponse.json(ACCOUNT_NOT_FOUND, { status: 404 });
  }

  const stripeCustomerId =
    account.subscription?.stripeCustomerId ??
    account.stripeCustomerId ??
    session.user.stripeCustomerId ??
    null;
  const stripeSubscriptionId =
    account.subscription?.stripeSubscriptionId ?? null;

  if (!stripeCustomerId) {
    return NextResponse.json([], { status: 200 });
  }

  try {
    const invoices = await getAccountInvoices(
      stripeCustomerId,
      stripeSubscriptionId
    );
    return NextResponse.json(invoices, { status: 200 });
  } catch (error) {
    console.error("Error fetching account invoices", account.id, error);
    return NextResponse.json(INTERNAL_ERROR, { status: 500 });
  }
}
