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
    getOwnerAccount(session.payload.userId),
    getPrices(),
  ]);

  if (!account) {
    redirect("/setup");
  }

  const prices: BillingPlan[] = [BASIC_PLAN, ...stripePrices, PRO_PLAN];

  return (
    <BillingClient
      token={session.token}
      accountId={account.id}
      priceId={account.subscription?.priceId ?? null}
      prices={prices}
    />
  );
}
