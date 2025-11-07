-- AlterTable UserProfile - Add personal info fields
ALTER TABLE "UserProfile"
ADD COLUMN "firstName" TEXT,
ADD COLUMN "lastName" TEXT,
ADD COLUMN "city" TEXT,
ADD COLUMN "state" TEXT,
ADD COLUMN "country" TEXT,
ADD COLUMN "photoUrl" TEXT;
