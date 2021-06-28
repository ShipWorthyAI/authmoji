/*
  Warnings:

  - The primary key for the `EmojiSequence` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[callbackUrl]` on the table `Account` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "callbackUrl" TEXT,
ADD COLUMN     "totalSequences" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "totalSequencesCompleted" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "totalSequencesFailed" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "EmojiSequence" DROP CONSTRAINT "EmojiSequence_pkey",
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD PRIMARY KEY ("id");
DROP SEQUENCE "EmojiSequence_id_seq";

-- CreateIndex
CREATE UNIQUE INDEX "Account.callbackUrl_unique" ON "Account"("callbackUrl");
