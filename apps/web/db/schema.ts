import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const emojiSequenceStatusEnum = pgEnum("EmojiSequenceStatus", [
  "PENDING",
  "COMPLETED",
  "FAILED",
]);

export const priceTypeEnum = pgEnum("PriceType", ["one_time", "recurring"]);

export const EmojiSequenceStatus = {
  PENDING: "PENDING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;

export type EmojiSequenceStatus =
  (typeof emojiSequenceStatusEnum.enumValues)[number];

export type PriceType = (typeof priceTypeEnum.enumValues)[number];

export type SubscriptionStatus =
  | "active"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "past_due"
  | "paused"
  | "trialing"
  | "unpaid";

export const users = pgTable("User", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  image: text("image"),
  authmojiEnabled: boolean("authmojiEnabled").notNull().default(false),
  stripeCustomerId: text("stripeCustomerId"),
  tel: text("tel").unique(),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
});

export const sessions = pgTable(
  "Session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expiresAt", { precision: 3 }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp("updatedAt", { precision: 3 })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
    ipAddress: text("ipAddress"),
    userAgent: text("userAgent"),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (table) => [index("Session.userId_index").on(table.userId)]
);

export const authAccounts = pgTable(
  "AuthAccount",
  {
    id: text("id").primaryKey(),
    accountId: text("accountId").notNull(),
    providerId: text("providerId").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    accessToken: text("accessToken"),
    refreshToken: text("refreshToken"),
    idToken: text("idToken"),
    accessTokenExpiresAt: timestamp("accessTokenExpiresAt", { precision: 3 }),
    refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt", { precision: 3 }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp("updatedAt", { precision: 3 })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (table) => [index("AuthAccount.userId_index").on(table.userId)]
);

export const verifications = pgTable(
  "Verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expiresAt", { precision: 3 }).notNull(),
    createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp("updatedAt", { precision: 3 })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (table) => [index("Verification.identifier_index").on(table.identifier)]
);

export const authmojis = pgTable(
  "Authmoji",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backupCodes").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    verified: boolean("verified").notNull().default(false),
    lastTotpCounter: integer("lastTotpCounter"),
    failedVerificationCount: integer("failedVerificationCount")
      .notNull()
      .default(0),
    lockedUntil: timestamp("lockedUntil", { precision: 3 }),
  },
  (table) => [
    index("Authmoji.secret_index").on(table.secret),
    index("Authmoji.userId_index").on(table.userId),
  ]
);

export const accounts = pgTable("Account", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  ownerId: text("ownerId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
  stripeCustomerId: text("stripeCustomerId").unique(),
  domain: text("domain").notNull().unique(),
  secret: text("secret")
    .notNull()
    .unique()
    .$defaultFn(() => crypto.randomUUID()),
  callbackUrl: text("callbackUrl"),
  totalSequences: integer("totalSequences").notNull().default(0),
  totalSequencesFailed: integer("totalSequencesFailed").notNull().default(0),
  totalSequencesCompleted: integer("totalSequencesCompleted")
    .notNull()
    .default(0),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
});

export const emojiSequences = pgTable(
  "EmojiSequence",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    tel: text("tel").notNull(),
    sequence: text("sequence").notNull(),
    answer: text("answer").notNull(),
    answer_length: integer("answer_length").notNull(),
    attempts: integer("attempts").notNull().default(0),
    status: emojiSequenceStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp("updatedAt", { precision: 3 })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
    accountId: text("accountId").references(() => accounts.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
  },
  (table) => [
    index("EmojiSequence.tel_accountId_index").on(table.tel, table.accountId),
  ]
);

export const products = pgTable("Product", {
  id: text("id").primaryKey(),
  active: boolean("active").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  image: text("image"),
  metadata: jsonb("metadata").$type<Record<string, string>>().notNull(),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
});

export const prices = pgTable("Price", {
  id: text("id").primaryKey(),
  active: boolean("active").notNull(),
  description: text("description"),
  unitAmount: integer("unitAmount").notNull(),
  currency: text("currency").notNull(),
  type: priceTypeEnum("type").notNull(),
  metadata: jsonb("metadata").$type<Record<string, string> | null>(),
  productId: text("productId")
    .notNull()
    .unique()
    .references(() => products.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
});

export const subscriptions = pgTable(
  "Subscription",
  {
    id: text("id").primaryKey(),
    plan: text("plan").notNull(),
    referenceId: text("referenceId").notNull(),
    stripeCustomerId: text("stripeCustomerId"),
    stripeSubscriptionId: text("stripeSubscriptionId"),
    status: text("status").notNull().default("incomplete"),
    periodStart: timestamp("periodStart", { precision: 3 }),
    periodEnd: timestamp("periodEnd", { precision: 3 }),
    trialStart: timestamp("trialStart", { precision: 3 }),
    trialEnd: timestamp("trialEnd", { precision: 3 }),
    cancelAtPeriodEnd: boolean("cancelAtPeriodEnd").default(false),
    cancelAt: timestamp("cancelAt", { precision: 3 }),
    canceledAt: timestamp("canceledAt", { precision: 3 }),
    endedAt: timestamp("endedAt", { precision: 3 }),
    seats: integer("seats"),
    billingInterval: text("billingInterval"),
    stripeScheduleId: text("stripeScheduleId"),
  },
  (table) => [
    index("Subscription.referenceId_index").on(table.referenceId),
    index("Subscription.stripeCustomerId_index").on(table.stripeCustomerId),
    index("Subscription.stripeSubscriptionId_index").on(
      table.stripeSubscriptionId
    ),
  ]
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type AuthAccount = typeof authAccounts.$inferSelect;
export type Verification = typeof verifications.$inferSelect;
export type Authmoji = typeof authmojis.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
export type EmojiSequence = typeof emojiSequences.$inferSelect;
export type NewEmojiSequence = typeof emojiSequences.$inferInsert;
export type Product = typeof products.$inferSelect;
export type Price = typeof prices.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
