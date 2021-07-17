/*
  Warnings:

  - You are about to drop the column `billingAddress` on the `Account` table. All the data in the column will be lost.
  - You are about to drop the column `paymentMethod` on the `Account` table. All the data in the column will be lost.
  - You are about to alter the column `unitAmount` on the `Price` table. The data in that column could be lost. The data in that column will be cast from `BigInt` to `Integer`.
  - You are about to drop the column `quantity` on the `Subscription` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[stripeCustomerId]` on the table `Account` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[accountId]` on the table `Subscription` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Account" DROP COLUMN "billingAddress",
DROP COLUMN "paymentMethod";

-- AlterTable
ALTER TABLE "Price" ALTER COLUMN "unitAmount" SET DATA TYPE INTEGER;

-- AlterTable
ALTER TABLE "Subscription" DROP COLUMN "quantity",
ADD COLUMN     "cancelAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Account.stripeCustomerId_unique" ON "Account"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription.accountId_unique" ON "Subscription"("accountId");

-- AddForeignKey
ALTER TABLE "Subscription" ADD FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
