import { NextResponse } from "next/server";

import { BAD_REQUEST, INTERNAL_ERROR, NOT_AUTHORIZED } from "@/lib/errors";
import { clearAuthCookie, verifyTokenHeader } from "@/lib/jwt";
import { createOrRetrieveCustomer, stripe } from "@/lib/stripe";
import { getAppUrl } from "@/lib/url";

export async function POST(request: Request) {
  const decodedToken = await verifyTokenHeader(request);
  if (!decodedToken) {
    const response = NextResponse.json(NOT_AUTHORIZED, { status: 401 });
    clearAuthCookie(response);
    return response;
  }

  let body: { accountId?: unknown; priceId?: unknown };
  try {
    body = (await request.json()) as {
      accountId?: unknown;
      priceId?: unknown;
    };
  } catch {
    return NextResponse.json(BAD_REQUEST, { status: 400 });
  }

  const accountId =
    typeof body.accountId === "string" ? body.accountId.trim() : "";
  const priceId = typeof body.priceId === "string" ? body.priceId.trim() : "";

  if (!accountId || !priceId) {
    return NextResponse.json(
      { ...BAD_REQUEST, message: "Account ID and Price ID are required." },
      { status: 400 }
    );
  }

  try {
    const customer = await createOrRetrieveCustomer(
      decodedToken.userId,
      accountId
    );

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      allowed_payment_method_types: ["card"],
      billing_address_collection: "required",
      customer,
      line_items: [
        {
          price: priceId,
        },
      ],
      success_url: `${getAppUrl()}/billing`,
      cancel_url: `${getAppUrl()}/billing`,
    });

    return NextResponse.json(
      { sessionId: session.id, url: session.url },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error creating Stripe checkout session", error);
    return NextResponse.json(INTERNAL_ERROR, { status: 500 });
  }
}
