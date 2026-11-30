import { NextResponse } from "next/server";

import { getAccountById } from "@/lib/accounts";
import {
  ACCOUNT_NOT_FOUND,
  INTERNAL_ERROR,
  NOT_AUTHORIZED,
} from "@/lib/errors";
import { clearAuthCookie, verifyTokenHeader } from "@/lib/jwt";
import { getAccountInvoices } from "@/lib/stripe";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const decodedToken = await verifyTokenHeader(request);
  if (!decodedToken) {
    const response = NextResponse.json(NOT_AUTHORIZED, { status: 401 });
    clearAuthCookie(response);
    return response;
  }

  const { id } = await context.params;
  const account = await getAccountById(id);

  if (!account || account.ownerId !== decodedToken.userId) {
    return NextResponse.json(ACCOUNT_NOT_FOUND, { status: 404 });
  }

  if (!account.stripeCustomerId || !account.subscription?.id) {
    return NextResponse.json([], { status: 200 });
  }

  try {
    const invoices = await getAccountInvoices(
      account.stripeCustomerId,
      account.subscription.id
    );
    return NextResponse.json(invoices, { status: 200 });
  } catch (error) {
    console.error("Error fetching account invoices", account.id, error);
    return NextResponse.json(INTERNAL_ERROR, { status: 500 });
  }
}
