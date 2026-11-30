import { eq } from "drizzle-orm";
import Stripe from "stripe";

import { db } from "@/db";
import {
  accounts,
  prices,
  type PriceType,
  products,
  subscriptions,
  type SubscriptionStatus,
  subscriptionStatusEnum,
} from "@/db/schema";
import type { InvoiceItem } from "@/types/sequences";

let stripeClient: Stripe | undefined;

export function getStripe(): Stripe {
  if (!stripeClient) {
    const apiKey =
      process.env.STRIPE_SECRET_KEY_LIVE ||
      process.env.STRIPE_SECRET_KEY ||
      "sk_test_unconfigured";

    stripeClient = new Stripe(apiKey);
  }

  return stripeClient;
}

export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop): unknown {
    const client = getStripe();
    const value: unknown = Reflect.get(client, prop, client);
    if (typeof value === "function") {
      return (value as (this: Stripe, ...args: unknown[]) => unknown).bind(
        client
      );
    }
    return value;
  },
});

export const toDateTime = (secs: number): Date => {
  return new Date(secs * 1000);
};

function normalizePriceType(type: Stripe.Price.Type): PriceType {
  return type === "recurring" ? "recurring" : "one_time";
}

function normalizeSubscriptionStatus(
  status: Stripe.Subscription.Status
): SubscriptionStatus {
  const validStatuses: readonly string[] = subscriptionStatusEnum.enumValues;
  if (validStatuses.includes(status)) {
    return status as SubscriptionStatus;
  }
  return "unpaid";
}

export const upsertProductRecord = async (
  product: Stripe.Product
): Promise<void> => {
  const productData = {
    id: product.id,
    active: product.active,
    name: product.name,
    description: product.description ?? null,
    image: product.images?.[0] ?? null,
    metadata: product.metadata,
  };

  console.log("Upserting product record", productData);

  await db
    .insert(products)
    .values(productData)
    .onConflictDoUpdate({
      target: products.id,
      set: {
        active: productData.active,
        name: productData.name,
        description: productData.description,
        image: productData.image,
        metadata: productData.metadata,
        updatedAt: new Date(),
      },
    });
};

export const upsertPriceRecord = async (price: Stripe.Price): Promise<void> => {
  const productId =
    typeof price.product === "string" ? price.product : price.product.id;

  const priceData = {
    id: price.id,
    productId,
    active: price.active,
    currency: price.currency,
    description: price.nickname ?? null,
    type: normalizePriceType(price.type),
    unitAmount: price.unit_amount ?? 0,
    metadata: price.metadata,
  };

  console.log("Upserting price record", priceData);

  await db
    .insert(prices)
    .values(priceData)
    .onConflictDoUpdate({
      target: prices.id,
      set: {
        productId: priceData.productId,
        active: priceData.active,
        currency: priceData.currency,
        description: priceData.description,
        type: priceData.type,
        unitAmount: priceData.unitAmount,
        metadata: priceData.metadata,
        updatedAt: new Date(),
      },
    });
};

export const manageSubscriptionStatusChange = async (
  subscriptionId: string,
  stripeCustomerId: string
): Promise<void> => {
  const account = await db.query.accounts.findFirst({
    where: { stripeCustomerId },
  });

  if (!account) {
    throw new Error(
      `Failed to find account for customer ID: ${stripeCustomerId}`
    );
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ["default_payment_method"],
  });

  const primaryItem = subscription.items.data[0];
  if (!primaryItem) {
    throw new Error(
      `Subscription ${subscription.id} has no subscription items`
    );
  }

  const status = normalizeSubscriptionStatus(subscription.status);

  const subscriptionData = {
    id: subscription.id,
    accountId: account.id,
    metadata: subscription.metadata,
    status,
    priceId: primaryItem.price.id,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    cancelAt: subscription.cancel_at
      ? toDateTime(subscription.cancel_at)
      : null,
    canceledAt: subscription.canceled_at
      ? toDateTime(subscription.canceled_at)
      : null,
    currentPeriodStart: toDateTime(primaryItem.current_period_start),
    currentPeriodEnd: toDateTime(primaryItem.current_period_end),
    endedAt: subscription.ended_at ? toDateTime(subscription.ended_at) : null,
  };

  if (subscriptionData.status === "canceled") {
    console.log(
      `Deleting subscription ${subscription.id} for account ${account.id}`
    );
    await db.delete(subscriptions).where(eq(subscriptions.id, subscription.id));
  } else {
    console.log(
      `Updating subscription ${subscription.id} status ${subscription.status} for account ${account.id}`
    );
    await db
      .insert(subscriptions)
      .values(subscriptionData)
      .onConflictDoUpdate({
        target: subscriptions.id,
        set: {
          accountId: subscriptionData.accountId,
          metadata: subscriptionData.metadata,
          status: subscriptionData.status,
          priceId: subscriptionData.priceId,
          cancelAtPeriodEnd: subscriptionData.cancelAtPeriodEnd,
          cancelAt: subscriptionData.cancelAt,
          canceledAt: subscriptionData.canceledAt,
          currentPeriodStart: subscriptionData.currentPeriodStart,
          currentPeriodEnd: subscriptionData.currentPeriodEnd,
          endedAt: subscriptionData.endedAt,
          updatedAt: new Date(),
        },
      });
  }
};

export const createOrRetrieveCustomer = async (
  userId: number,
  accountId: string
): Promise<string> => {
  const account = await db.query.accounts.findFirst({
    where: { id: accountId },
  });

  if (!account || account.ownerId !== userId) {
    throw new Error(`Failed to find account for ID: ${accountId}`);
  }

  if (account.stripeCustomerId) {
    return account.stripeCustomerId;
  }

  const user = await db.query.users.findFirst({
    where: { id: userId },
  });

  if (!user) {
    throw new Error(`Failed to find user for ID: ${userId}`);
  }

  const customer = await stripe.customers.create({
    name: user.name ?? undefined,
    email: user.email ?? undefined,
    phone: user.tel,
    metadata: {
      userId: String(user.id),
      accountId: account.id,
    },
  });

  await db
    .update(accounts)
    .set({
      stripeCustomerId: customer.id,
      updatedAt: new Date(),
    })
    .where(eq(accounts.id, account.id));

  console.log(`New customer created for ${accountId}.`);
  return customer.id;
};

export const updateStripeUsage = async (
  stripeCustomerIdOrSubscriptionId: string,
  quantity?: number
): Promise<void> => {
  const usageValue = String(
    quantity ??
      Number(process.env.USAGE_THRESHOLD ?? process.env.USAGE_THREASHOLD ?? 100)
  );
  const eventName = process.env.STRIPE_METER_EVENT_NAME ?? "authmoji_sequences";
  const identifier = crypto.randomUUID();

  try {
    let stripeCustomerId = stripeCustomerIdOrSubscriptionId;
    if (stripeCustomerIdOrSubscriptionId.startsWith("sub_")) {
      const subscription = await stripe.subscriptions.retrieve(
        stripeCustomerIdOrSubscriptionId
      );
      stripeCustomerId =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;
    }

    await stripe.billing.meterEvents.create({
      event_name: eventName,
      identifier,
      timestamp: Math.floor(Date.now() / 1000),
      payload: {
        stripe_customer_id: stripeCustomerId,
        value: usageValue,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(
      `Usage report failed for ${stripeCustomerIdOrSubscriptionId} with identifier ${identifier}: ${message}`
    );
  }
};

function mapStripeInvoice(invoice: Stripe.Invoice): InvoiceItem {
  const lineItem = invoice.lines.data[0];

  return {
    id: invoice.id || lineItem?.id || "",
    amountDue: invoice.amount_due,
    amountPaid: invoice.amount_paid,
    periodStart: invoice.period_start * 1000,
    periodEnd: invoice.period_end * 1000,
    status: invoice.status,
    hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
    quantity: lineItem?.quantity ?? null,
    description: lineItem?.description ?? null,
  };
}

export const getAccountInvoices = async (
  stripeCustomerId: string,
  subscriptionId: string
): Promise<InvoiceItem[]> => {
  const [invoiceList, upcomingInvoice] = await Promise.all([
    stripe.invoices.list({
      customer: stripeCustomerId,
      subscription: subscriptionId,
    }),
    stripe.invoices
      .createPreview({
        customer: stripeCustomerId,
        subscription: subscriptionId,
      })
      .catch(() => null),
  ]);

  const items: InvoiceItem[] = [];

  if (upcomingInvoice) {
    items.push(mapStripeInvoice(upcomingInvoice));
  }

  for (const invoice of invoiceList.data) {
    items.push(mapStripeInvoice(invoice));
  }

  return items;
};

export type PricingPlan = {
  id: string;
  name: string;
  price: string;
  features: string;
  limit: string;
};

export const getPrices = async (): Promise<PricingPlan[]> => {
  try {
    const activePrices = await db
      .select()
      .from(prices)
      .where(eq(prices.active, true));

    return activePrices.map((price) => ({
      id: price.id,
      name: price.description ?? "",
      price: `$${price.unitAmount / 100}`,
      features: price.metadata?.features ?? "",
      limit: price.metadata?.limit ?? "",
    }));
  } catch (error) {
    console.error("getPrices", error);
    return [];
  }
};
