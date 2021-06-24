/*
  Warnings:

  - A unique constraint covering the columns `[secret]` on the table `Account` will be added. If there are existing duplicate values, this will fail.
  - The required column `secret` was added to the `Account` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.

*/
-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "secret" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Account.secret_unique" ON "Account"("secret");
