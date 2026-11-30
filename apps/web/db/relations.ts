import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
  users: {
    accounts: r.many.accounts({
      from: r.users.id,
      to: r.accounts.ownerId,
    }),
  },
  accounts: {
    owner: r.one.users({
      from: r.accounts.ownerId,
      to: r.users.id,
    }),
    emojiSequences: r.many.emojiSequences({
      from: r.accounts.id,
      to: r.emojiSequences.accountId,
    }),
    subscription: r.one.subscriptions({
      from: r.accounts.id,
      to: r.subscriptions.accountId,
    }),
  },
  emojiSequences: {
    account: r.one.accounts({
      from: r.emojiSequences.accountId,
      to: r.accounts.id,
    }),
  },
  products: {
    price: r.one.prices({
      from: r.products.id,
      to: r.prices.productId,
    }),
  },
  prices: {
    product: r.one.products({
      from: r.prices.productId,
      to: r.products.id,
    }),
    subscriptions: r.many.subscriptions({
      from: r.prices.id,
      to: r.subscriptions.priceId,
    }),
  },
  subscriptions: {
    price: r.one.prices({
      from: r.subscriptions.priceId,
      to: r.prices.id,
    }),
    account: r.one.accounts({
      from: r.subscriptions.accountId,
      to: r.accounts.id,
    }),
  },
}));
