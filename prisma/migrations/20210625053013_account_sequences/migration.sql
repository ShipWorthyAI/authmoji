-- DropIndex
DROP INDEX "EmojiSequence.tel_unique";

-- AlterTable
ALTER TABLE "EmojiSequence" ADD COLUMN     "accountId" TEXT;

-- CreateIndex
CREATE INDEX "EmojiSequence.tel_accountId_index" ON "EmojiSequence"("tel", "accountId");

-- AddForeignKey
ALTER TABLE "EmojiSequence" ADD FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
