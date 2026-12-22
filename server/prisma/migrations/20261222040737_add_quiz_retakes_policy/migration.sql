-- AlterTable
ALTER TABLE "Quiz" ADD COLUMN     "allowRetakes" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "maxAttempts" INTEGER NOT NULL DEFAULT 1;
