/*
  Warnings:

  - A unique constraint covering the columns `[domain]` on the table `Account` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `domain` to the `Account` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "domain" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Account.domain_unique" ON "Account"("domain");
