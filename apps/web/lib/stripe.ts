import type { StripePlan } from "@better-auth/stripe";
import { eq } from "drizzle-orm";
import Stripe from "stripe";

import { db } from "@/db";
import { prices, type PriceType, products } from "@/db/schema";
import type { InvoiceItem } from "@/types/sequences";

let stripeClient: Stripe | undefined;

export function isStripeConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY_LIVE || process.env.STRIPE_SECRET_KEY
  );
}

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

function normalizePriceType(type: Stripe.Price.Type): PriceType {
  return type === "recurring" ? "recurring" : "one_time";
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
  stripeSubscriptionId?: string | null
): Promise<InvoiceItem[]> => {
  const filter = stripeSubscriptionId
    ? { customer: stripeCustomerId, subscription: stripeSubscriptionId }
    : { customer: stripeCustomerId };

  const [invoiceList, upcomingInvoice] = await Promise.all([
    stripe.invoices.list(filter),
    stripe.invoices.createPreview(filter).catch(() => null),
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

export const getStripePlans = async (): Promise<StripePlan[]> => {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return [];
  }

  const activePrices = await db
    .select()
    .from(prices)
    .where(eq(prices.active, true));

  return activePrices.map((price) => ({
    name: price.id,
    priceId: price.id,
    limits: price.metadata ?? undefined,
  }));
};
