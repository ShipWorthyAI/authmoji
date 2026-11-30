CREATE TYPE "EmojiSequenceStatus" AS ENUM('PENDING', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TYPE "PriceType" AS ENUM('one_time', 'recurring');--> statement-breakpoint
CREATE TYPE "SubscriptionStatus" AS ENUM('trialing', 'active', 'canceled', 'incomplete', 'incomplete_expired', 'past_due', 'unpaid');--> statement-breakpoint
CREATE TABLE "Account" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"ownerId" integer NOT NULL,
	"stripeCustomerId" text UNIQUE,
	"domain" text NOT NULL UNIQUE,
	"secret" text NOT NULL UNIQUE,
	"callbackUrl" text,
	"totalSequences" integer DEFAULT 0 NOT NULL,
	"totalSequencesFailed" integer DEFAULT 0 NOT NULL,
	"totalSequencesCompleted" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "EmojiSequence" (
	"id" text PRIMARY KEY,
	"tel" text NOT NULL,
	"sequence" text NOT NULL,
	"answer" text NOT NULL,
	"answer_length" integer NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"status" "EmojiSequenceStatus" DEFAULT 'PENDING'::"EmojiSequenceStatus" NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL,
	"accountId" text
);
--> statement-breakpoint
CREATE TABLE "Price" (
	"id" text PRIMARY KEY,
	"active" boolean NOT NULL,
	"description" text,
	"unitAmount" integer NOT NULL,
	"currency" text NOT NULL,
	"type" "PriceType" NOT NULL,
	"metadata" jsonb,
	"productId" text NOT NULL UNIQUE,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Product" (
	"id" text PRIMARY KEY,
	"active" boolean NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"image" text,
	"metadata" jsonb NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Subscription" (
	"id" text PRIMARY KEY,
	"status" "SubscriptionStatus" NOT NULL,
	"metadata" jsonb NOT NULL,
	"priceId" text NOT NULL,
	"cancelAtPeriodEnd" boolean NOT NULL,
	"currentPeriodStart" timestamp(3) NOT NULL,
	"currentPeriodEnd" timestamp(3) NOT NULL,
	"endedAt" timestamp(3),
	"cancelAt" timestamp(3),
	"canceledAt" timestamp(3),
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL,
	"accountId" text NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE "User" (
	"id" serial PRIMARY KEY,
	"name" text,
	"tel" text NOT NULL UNIQUE,
	"verified" boolean DEFAULT false NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"sequences" integer DEFAULT 0 NOT NULL,
	"completed" integer DEFAULT 0 NOT NULL,
	"email" text UNIQUE,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp(3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE INDEX "EmojiSequence.tel_accountId_index" ON "EmojiSequence" ("tel","accountId");--> statement-breakpoint
ALTER TABLE "Account" ADD CONSTRAINT "Account_ownerId_User_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "EmojiSequence" ADD CONSTRAINT "EmojiSequence_accountId_Account_id_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "Price" ADD CONSTRAINT "Price_productId_Product_id_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_priceId_Price_id_fkey" FOREIGN KEY ("priceId") REFERENCES "Price"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_accountId_Account_id_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;