CREATE TABLE "AuthAccount" (
	"id" text PRIMARY KEY,
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" text NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp(3),
	"refreshTokenExpiresAt" timestamp(3),
	"scope" text,
	"password" text,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Authmoji" (
	"id" text PRIMARY KEY,
	"secret" text NOT NULL,
	"backupCodes" text NOT NULL,
	"userId" text NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"lastTotpCounter" integer,
	"failedVerificationCount" integer DEFAULT 0 NOT NULL,
	"lockedUntil" timestamp(3)
);
--> statement-breakpoint
CREATE TABLE "Session" (
	"id" text PRIMARY KEY,
	"expiresAt" timestamp(3) NOT NULL,
	"token" text NOT NULL UNIQUE,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"userId" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Verification" (
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp(3) NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Account" DROP CONSTRAINT "Account_ownerId_User_id_fkey";--> statement-breakpoint
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_priceId_Price_id_fkey";--> statement-breakpoint
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_accountId_Account_id_fkey";--> statement-breakpoint
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_accountId_key";--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "plan" text;--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "referenceId" text;--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "stripeCustomerId" text;--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "stripeSubscriptionId" text;--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "periodStart" timestamp(3);--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "periodEnd" timestamp(3);--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "trialStart" timestamp(3);--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "trialEnd" timestamp(3);--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "seats" integer;--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "billingInterval" text;--> statement-breakpoint
ALTER TABLE "Subscription" ADD COLUMN "stripeScheduleId" text;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "image" text;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "authmojiEnabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ADD COLUMN "stripeCustomerId" text;--> statement-breakpoint
UPDATE "Subscription" s
SET
	"plan" = lower(s."priceId"),
	"referenceId" = s."accountId",
	"stripeSubscriptionId" = s."id",
	"stripeCustomerId" = a."stripeCustomerId",
	"periodStart" = s."currentPeriodStart",
	"periodEnd" = s."currentPeriodEnd"
FROM "Account" a
WHERE s."accountId" = a."id";--> statement-breakpoint
UPDATE "Subscription"
SET
	"plan" = COALESCE("plan", lower("priceId")),
	"referenceId" = COALESCE("referenceId", "accountId"),
	"stripeSubscriptionId" = COALESCE("stripeSubscriptionId", "id"),
	"periodStart" = COALESCE("periodStart", "currentPeriodStart"),
	"periodEnd" = COALESCE("periodEnd", "currentPeriodEnd")
WHERE "plan" IS NULL OR "referenceId" IS NULL;--> statement-breakpoint
ALTER TABLE "Subscription" ALTER COLUMN "plan" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "Subscription" ALTER COLUMN "referenceId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "Subscription" DROP COLUMN "metadata";--> statement-breakpoint
ALTER TABLE "Subscription" DROP COLUMN "priceId";--> statement-breakpoint
ALTER TABLE "Subscription" DROP COLUMN "currentPeriodStart";--> statement-breakpoint
ALTER TABLE "Subscription" DROP COLUMN "currentPeriodEnd";--> statement-breakpoint
ALTER TABLE "Subscription" DROP COLUMN "createdAt";--> statement-breakpoint
ALTER TABLE "Subscription" DROP COLUMN "updatedAt";--> statement-breakpoint
ALTER TABLE "Subscription" DROP COLUMN "accountId";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN "verified";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN "attempts";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN "sequences";--> statement-breakpoint
ALTER TABLE "User" DROP COLUMN "completed";--> statement-breakpoint
ALTER TABLE "Account" ALTER COLUMN "ownerId" SET DATA TYPE text USING "ownerId"::text;--> statement-breakpoint
ALTER TABLE "Subscription" ALTER COLUMN "status" SET DATA TYPE text USING "status"::text;--> statement-breakpoint
ALTER TABLE "Subscription" ALTER COLUMN "status" SET DEFAULT 'incomplete';--> statement-breakpoint
ALTER TABLE "Subscription" ALTER COLUMN "cancelAtPeriodEnd" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "Subscription" ALTER COLUMN "cancelAtPeriodEnd" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
DROP SEQUENCE IF EXISTS "User_id_seq";--> statement-breakpoint
ALTER TABLE "User" ALTER COLUMN "id" SET DATA TYPE text USING "id"::text;--> statement-breakpoint
UPDATE "User" u
SET "stripeCustomerId" = sub."stripeCustomerId"
FROM (
	SELECT DISTINCT ON ("ownerId") "ownerId", "stripeCustomerId"
	FROM "Account"
	WHERE "stripeCustomerId" IS NOT NULL
	ORDER BY "ownerId", "createdAt" ASC
) sub
WHERE u."id" = sub."ownerId" AND u."stripeCustomerId" IS NULL;--> statement-breakpoint
UPDATE "User" SET "name" = COALESCE("name", "email", "tel", 'User ' || "id") WHERE "name" IS NULL;--> statement-breakpoint
UPDATE "User" SET "email" = COALESCE("email", 'user-' || "id" || '@authmoji.local') WHERE "email" IS NULL;--> statement-breakpoint
ALTER TABLE "User" ALTER COLUMN "name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ALTER COLUMN "tel" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "User" ALTER COLUMN "email" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "AuthAccount.userId_index" ON "AuthAccount" ("userId");--> statement-breakpoint
CREATE INDEX "Authmoji.secret_index" ON "Authmoji" ("secret");--> statement-breakpoint
CREATE INDEX "Authmoji.userId_index" ON "Authmoji" ("userId");--> statement-breakpoint
CREATE INDEX "Session.userId_index" ON "Session" ("userId");--> statement-breakpoint
CREATE INDEX "Subscription.referenceId_index" ON "Subscription" ("referenceId");--> statement-breakpoint
CREATE INDEX "Subscription.stripeCustomerId_index" ON "Subscription" ("stripeCustomerId");--> statement-breakpoint
CREATE INDEX "Subscription.stripeSubscriptionId_index" ON "Subscription" ("stripeSubscriptionId");--> statement-breakpoint
CREATE INDEX "Verification.identifier_index" ON "Verification" ("identifier");--> statement-breakpoint
ALTER TABLE "Account" ADD CONSTRAINT "Account_ownerId_User_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "AuthAccount" ADD CONSTRAINT "AuthAccount_userId_User_id_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "Authmoji" ADD CONSTRAINT "Authmoji_userId_User_id_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_User_id_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
DROP TYPE "SubscriptionStatus";