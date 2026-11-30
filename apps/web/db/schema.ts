import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const emojiSequenceStatusEnum = pgEnum("EmojiSequenceStatus", [
  "PENDING",
  "COMPLETED",
  "FAILED",
]);

export const priceTypeEnum = pgEnum("PriceType", ["one_time", "recurring"]);

export const subscriptionStatusEnum = pgEnum("SubscriptionStatus", [
  "trialing",
  "active",
  "canceled",
  "incomplete",
  "incomplete_expired",
  "past_due",
  "unpaid",
]);

export const EmojiSequenceStatus = {
  PENDING: "PENDING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;

export type EmojiSequenceStatus =
  (typeof emojiSequenceStatusEnum.enumValues)[number];

export type PriceType = (typeof priceTypeEnum.enumValues)[number];

export type SubscriptionStatus =
  (typeof subscriptionStatusEnum.enumValues)[number];

export const users = pgTable("User", {
  id: serial("id").primaryKey(),
  name: text("name"),
  tel: text("tel").notNull().unique(),
  verified: boolean("verified").notNull().default(false),
  attempts: integer("attempts").notNull().default(0),
  sequences: integer("sequences").notNull().default(0),
  completed: integer("completed").notNull().default(0),
  email: text("email").unique(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
});

export const accounts = pgTable("Account", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  ownerId: integer("ownerId")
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

export const subscriptions = pgTable("Subscription", {
  id: text("id").primaryKey(),
  status: subscriptionStatusEnum("status").notNull(),
  metadata: jsonb("metadata").$type<Record<string, string>>().notNull(),
  priceId: text("priceId")
    .notNull()
    .references(() => prices.id, { onDelete: "cascade", onUpdate: "cascade" }),
  cancelAtPeriodEnd: boolean("cancelAtPeriodEnd").notNull(),
  currentPeriodStart: timestamp("currentPeriodStart", {
    precision: 3,
  }).notNull(),
  currentPeriodEnd: timestamp("currentPeriodEnd", { precision: 3 }).notNull(),
  endedAt: timestamp("endedAt", { precision: 3 }),
  cancelAt: timestamp("cancelAt", { precision: 3 }),
  canceledAt: timestamp("canceledAt", { precision: 3 }),
  createdAt: timestamp("createdAt", { precision: 3 }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3 })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
  accountId: text("accountId")
    .notNull()
    .unique()
    .references(() => accounts.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
export type EmojiSequence = typeof emojiSequences.$inferSelect;
export type NewEmojiSequence = typeof emojiSequences.$inferInsert;
export type Product = typeof products.$inferSelect;
export type Price = typeof prices.$inferSelect;
export type Subscription = typeof subscriptions.$inferSelect;
