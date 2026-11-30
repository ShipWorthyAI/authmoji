import { authmoji } from "@authmoji/better-auth";
import { stripe } from "@better-auth/stripe";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { db } from "@/db";
import {
  authAccounts,
  authmojis,
  sessions,
  subscriptions,
  users,
  verifications,
} from "@/db/schema";

import {
  getStripe,
  getStripePlans,
  isStripeConfigured,
  upsertPriceRecord,
  upsertProductRecord,
} from "./stripe";
import { sendMessage } from "./twilio";
import { getAppUrl } from "./url";

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

const answerLength = parsePositiveInt(process.env.ANSWER_LENGTH, 3);
const choiceCount = Math.max(
  answerLength,
  parsePositiveInt(process.env.SEQUENCE_LENGTH, 8)
);
const otpPeriodMinutes = parsePositiveInt(
  process.env.SEQUENCE_EXPIRE_MINUTES,
  5
);
const maxAttempts = parsePositiveInt(process.env.MAX_ATTEMPTS, 3);

export const auth = betterAuth({
  appName: "Authmoji",
  baseURL: process.env.BETTER_AUTH_URL || getAppUrl(),
  secret: process.env.BETTER_AUTH_SECRET || process.env.JWT_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: users,
      session: sessions,
      account: authAccounts,
      verification: verifications,
      authmoji: authmojis,
      subscription: subscriptions,
    },
  }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      tel: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },
  plugins: [
    authmoji({
      issuer: "Authmoji",
      otpOptions: {
        length: answerLength,
        choiceCount,
        period: otpPeriodMinutes,
        allowedAttempts: maxAttempts,
        sendOTP: async ({ user, code }) => {
          const appHost = new URL(getAppUrl()).hostname;
          const message = `${code} is your Authmoji.\n\n@${appHost} #${code}`;
          const tel =
            "tel" in user && typeof user.tel === "string" && user.tel.trim()
              ? user.tel.trim()
              : null;

          if (tel) {
            const result = await sendMessage(tel, message);
            if (result?.errorMessage) {
              throw new Error(result.errorMessage);
            }
            return;
          }

          console.log(`[Authmoji OTP] ${user.email}: ${message}`);
        },
      },
      totpOptions: {
        length: answerLength,
        choiceCount,
        period: 30,
      },
    }),
    stripe({
      stripeClient: getStripe(),
      stripeWebhookSecret:
        process.env.STRIPE_WEBHOOK_SECRET || "whsec_unconfigured",
      createCustomerOnSignUp: isStripeConfigured(),
      onEvent: async (event) => {
        switch (event.type) {
          case "product.created":
          case "product.updated":
            await upsertProductRecord(event.data.object);
            break;
          case "price.created":
          case "price.updated":
            await upsertPriceRecord(event.data.object);
            break;
          default:
            break;
        }
      },
      subscription: {
        enabled: true,
        plans: getStripePlans,
        authorizeReference: async ({ user, referenceId }) => {
          if (referenceId === user.id) {
            return true;
          }

          const account = await db.query.accounts.findFirst({
            where: {
              id: referenceId,
              ownerId: user.id,
            },
          });

          return Boolean(account);
        },
        getCheckoutSessionParams: () => ({
          params: {
            billing_address_collection: "required",
          },
        }),
      },
    }),
    nextCookies(),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
