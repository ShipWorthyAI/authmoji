import { NextResponse } from "next/server";
import type Stripe from "stripe";

import {
  manageSubscriptionStatusChange,
  stripe,
  upsertPriceRecord,
  upsertProductRecord,
} from "@/lib/stripe";

const relevantEvents = new Set([
  "product.created",
  "product.updated",
  "price.created",
  "price.updated",
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

export function HEAD() {
  return new NextResponse(null, { status: 200 });
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const sig = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig || !webhookSecret) {
    return new NextResponse(
      "Webhook Error: Missing Stripe signature or webhook secret.",
      { status: 400 }
    );
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`Webhook signature verification failed: ${message}`);
    return new NextResponse(`Webhook Error: ${message}`, { status: 400 });
  }

  if (relevantEvents.has(event.type)) {
    try {
      switch (event.type) {
        case "product.created":
        case "product.updated":
          await upsertProductRecord(event.data.object);
          break;
        case "price.created":
        case "price.updated":
          await upsertPriceRecord(event.data.object);
          break;
        case "customer.subscription.created":
        case "customer.subscription.updated":
        case "customer.subscription.deleted": {
          const subscription = event.data.object;
          const customerId =
            typeof subscription.customer === "string"
              ? subscription.customer
              : subscription.customer.id;

          await manageSubscriptionStatusChange(subscription.id, customerId);
          break;
        }
        case "checkout.session.completed": {
          const checkoutSession = event.data.object;
          if (checkoutSession.mode === "subscription") {
            const subscriptionId =
              typeof checkoutSession.subscription === "string"
                ? checkoutSession.subscription
                : checkoutSession.subscription?.id;

            const customerId =
              typeof checkoutSession.customer === "string"
                ? checkoutSession.customer
                : checkoutSession.customer?.id;

            if (!subscriptionId || !customerId) {
              throw new Error(
                "Missing subscription or customer ID on completed checkout session."
              );
            }

            await manageSubscriptionStatusChange(subscriptionId, customerId);
          }
          break;
        }
        default:
          throw new Error(`Unhandled relevant event: ${event.type}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error("Webhook handler failed:", error);
      return NextResponse.json(
        { error: "Webhook handler failed. View logs.", message },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
