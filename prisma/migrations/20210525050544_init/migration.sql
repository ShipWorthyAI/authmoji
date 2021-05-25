-- CreateTable
CREATE TABLE "EmojiSequence" (
    "id" SERIAL NOT NULL,
    "tel" TEXT NOT NULL,
    "sequence" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "answer_length" INTEGER NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "tel" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sequences" INTEGER NOT NULL DEFAULT 0,
    "completed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmojiSequence.tel_unique" ON "EmojiSequence"("tel");

-- CreateIndex
CREATE UNIQUE INDEX "User.tel_unique" ON "User"("tel");
