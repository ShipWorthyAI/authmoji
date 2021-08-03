import { Account, Prisma, User } from '@prisma/client';
import Stripe from 'stripe';
import { v4 as uuid } from 'uuid';

import prisma from './prisma';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY_LIVE ?? process.env.STRIPE_SECRET_KEY, {
  // https://github.com/stripe/stripe-node#configuration
  apiVersion: '2020-08-27',
});

export const upsertProductRecord = async (product: Stripe.Product) => {
  const productData: Prisma.ProductUncheckedCreateWithoutPriceInput = {
    id: product.id,
    active: product.active,
    name: product.name,
    description: product.description,
    image: product.images?.[0] ?? null,
    metadata: product.metadata,
  };

  console.log('Upserting product record', productData);

  await prisma.product.upsert({
    where: { id: product.id },
    update: productData,
    create: productData,
  });
};

export const upsertPriceRecord = async (price: Stripe.Price) => {
  const priceData: Prisma.PriceUncheckedCreateInput = {
    id: price.id,
    productId: typeof price.product === 'string' ? price.product : price.product.id,
    active: price.active,
    currency: price.currency,
    description: price.nickname,
    type: price.type,
    unitAmount: price.unit_amount,
    metadata: price.metadata,
  };

  console.log('Upserting price record', priceData);

  await prisma.price.upsert({
    where: { id: price.id },
    update: priceData,
    create: priceData,
  });
};

export const manageSubscriptionStatusChange = async (subscriptionId: string, stripeCustomerId: string) => {
  const account = await prisma.account.findUnique({ where: { stripeCustomerId } });
  if (!account) throw Error(`Failed to find account for customer ID: ${stripeCustomerId}`); // TODO: Handle error here

  const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ['default_payment_method'],
  });

  // Upsert the latest status of the subscription object.
  const subscriptionData: Prisma.SubscriptionUncheckedCreateInput = {
    id: subscription.id,
    accountId: account.id,
    metadata: subscription.metadata,
    status: subscription.status,
    priceId: subscription.items.data[0].price.id,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    cancelAt: subscription.cancel_at ? toDateTime(subscription.cancel_at) : null,
    canceledAt: subscription.canceled_at ? toDateTime(subscription.canceled_at) : null,
    currentPeriodStart: toDateTime(subscription.current_period_start),
    currentPeriodEnd: toDateTime(subscription.current_period_end),
    endedAt: subscription.ended_at ? toDateTime(subscription.ended_at) : null,
  };

  if (subscriptionData.status === 'canceled') {
    console.log(`Deleteing subscription ${subscription.id} for account ${account.id}`);
    await prisma.subscription.delete({ where: { id: subscription.id } });
  } else {
    console.log(`Updating subscription ${subscription.id} status ${subscription.status} for account ${account.id}`);
    await prisma.subscription.upsert({
      where: { id: subscription.id },
      update: subscriptionData,
      create: subscriptionData,
    });
  }
};

export const toDateTime = secs => {
  var t = new Date('1970-01-01T00:30:00Z'); // Unix epoch start.
  t.setSeconds(secs);
  return t;
};

export const createOrRetrieveCustomer = async (userId: number, accountId: string) => {
  const account: Account = await prisma.account.findUnique({
    where: { id: accountId },
  });

  if (!account || account.ownerId !== userId) throw new Error(`Failed to find account for ID: ${accountId}`);

  if (account.stripeCustomerId) {
    return account.stripeCustomerId;
  }

  const user: User = await prisma.user.findUnique({
    where: { id: userId },
  });

  // No customer record found, let's create one.
  const customer = await stripe.customers.create({
    name: user.name,
    email: user.email,
    phone: user.tel,
    metadata: {
      userId: user.id,
      accountId: account.id,
    },
  });

  await prisma.account.update({
    where: { id: account.id },
    data: { stripeCustomerId: customer.id },
  });

  console.log(`New customer created for ${accountId}.`);
  return customer.id;
};

export const updateStripeUsage = async (subscriptionId: string) => {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ['items'],
  });
  const subscriptionItemID = subscription.items.data[0].id;

  // The idempotency key allows to retry this usage record call if it fails.
  const idempotencyKey = uuid();

  try {
    await stripe.subscriptionItems.createUsageRecord(
      subscriptionItemID,
      {
        quantity: Number(process.env.USAGE_THREASHOLD),
        timestamp: Date.now() / 1000,
        action: 'set',
      },
      {
        idempotencyKey,
      },
    );
  } catch (error) {
    console.error(`Usage report failed for item ID ${subscriptionItemID} with
  idempotency key ${idempotencyKey}: ${error.toString()}`);
  }
};

export const getPrices = async (): Promise<
  Array<{
    id: string;
    name: string;
    price: string;
    features: string;
    limit: string;
  }>
> => {
  try {
    const prices = await prisma.price.findMany({
      where: {
        active: true,
      },
    });

    return prices.map(price => ({
      id: price.id,
      name: price.description,
      price: `$${price.unitAmount / 100}`,
      features: price.metadata['features'],
      limit: price.metadata['limit'],
    }));
  } catch (error) {
    console.error('getPrices', error);
    return [];
  }
};
