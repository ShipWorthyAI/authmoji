-- CreateEnum
CREATE TYPE "EmojiSequenceStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "EmojiSequence" ADD COLUMN     "status" "EmojiSequenceStatus" NOT NULL DEFAULT E'PENDING';
