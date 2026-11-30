import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
  users: {
    accounts: r.many.accounts({
      from: r.users.id,
      to: r.accounts.ownerId,
    }),
    sessions: r.many.sessions({
      from: r.users.id,
      to: r.sessions.userId,
    }),
    authAccounts: r.many.authAccounts({
      from: r.users.id,
      to: r.authAccounts.userId,
    }),
    authmojis: r.many.authmojis({
      from: r.users.id,
      to: r.authmojis.userId,
    }),
  },
  sessions: {
    user: r.one.users({
      from: r.sessions.userId,
      to: r.users.id,
    }),
  },
  authAccounts: {
    user: r.one.users({
      from: r.authAccounts.userId,
      to: r.users.id,
    }),
  },
  authmojis: {
    user: r.one.users({
      from: r.authmojis.userId,
      to: r.users.id,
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
  },
}));
