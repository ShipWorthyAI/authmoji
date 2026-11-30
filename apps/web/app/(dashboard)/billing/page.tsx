import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getAuthSession, getOwnerAccount } from "@/lib/auth";
import { getPrices } from "@/lib/stripe";

import { BillingClient, type BillingPlan } from "./BillingClient";

export const metadata: Metadata = {
  title: "Billing | Authmoji",
};

const BASIC_PLAN: BillingPlan = {
  id: "",
  name: "Basic",
  price: "Free",
  limit: "",
  features: "Up to 1000 auths",
};

const PRO_PLAN: BillingPlan = {
  id: "pro",
  name: "Pro",
  price: "",
  limit: "",
  features: "Unlimited Auths · Priority Support · Teams · Custom Branding",
  disabled: true,
};

export default async function BillingPage() {
  const session = await getAuthSession();
  if (!session) {
    redirect("/");
  }

  const [account, stripePrices] = await Promise.all([
    getOwnerAccount(session.user.id),
    getPrices(),
  ]);

  if (!account) {
    redirect("/setup");
  }

  const activeSubscription = account.subscription;
  const matchedPrice = activeSubscription
    ? stripePrices.find(
        (price) =>
          price.id.toLowerCase() === activeSubscription.plan.toLowerCase()
      )
    : undefined;
  const currentPriceId = matchedPrice?.id ?? activeSubscription?.plan ?? null;
  const hasStripeCustomer = Boolean(
    activeSubscription?.stripeCustomerId ||
    account.stripeCustomerId ||
    session.user.stripeCustomerId
  );

  const prices: BillingPlan[] = [BASIC_PLAN, ...stripePrices, PRO_PLAN];

  return (
    <BillingClient
      accountId={account.id}
      priceId={currentPriceId}
      stripeSubscriptionId={activeSubscription?.stripeSubscriptionId ?? null}
      cancelAtPeriodEnd={Boolean(activeSubscription?.cancelAtPeriodEnd)}
      hasStripeCustomer={hasStripeCustomer}
      prices={prices}
    />
  );
}
