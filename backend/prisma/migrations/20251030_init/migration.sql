-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "PrayerRequestStatus" AS ENUM ('ACTIVE', 'IN_PRAYER', 'CLOSED');

-- CreateEnum
CREATE TYPE "PrayerMatchStatus" AS ENUM ('PENDING', 'COMPLETED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('INAPPROPRIATE_CONTENT', 'SPAM_OR_ADVERTISING', 'OFFENSIVE_LANGUAGE', 'PERSONAL_ATTACKS', 'MEDICAL_ADVICE_REQUEST', 'FINANCIAL_SOLICITATION', 'POLITICAL_CONTENT', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ModerationStatus" AS ENUM ('APPROVED', 'REJECTED', 'FLAGGED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firebaseUid" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "isBanned" BOOLEAN NOT NULL DEFAULT false,
    "bannedAt" TIMESTAMP(3),
    "bannedReason" TEXT,
    "canComment" BOOLEAN NOT NULL DEFAULT true,
    "commentBanReason" TEXT,
    "commentBannedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "denominations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "bibleTranslation" TEXT NOT NULL DEFAULT 'BSB',
    "bibleFontSize" DOUBLE PRECISION NOT NULL DEFAULT 18.0,
    "includeApocrypha" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeviceToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeviceToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reflection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mood" TEXT,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reflection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReflectionResponse" (
    "id" TEXT NOT NULL,
    "reflectionId" TEXT NOT NULL,
    "scriptureRef" TEXT NOT NULL,
    "scriptureText" TEXT NOT NULL,
    "responseText" TEXT NOT NULL,
    "deepDiveText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReflectionResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT,
    "details" TEXT,
    "status" "PrayerRequestStatus" NOT NULL DEFAULT 'ACTIVE',
    "isAnswered" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrayerRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerMatch" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "intercessorUserId" TEXT NOT NULL,
    "status" "PrayerMatchStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "message" TEXT,

    CONSTRAINT "PrayerMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerReport" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "description" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    "resolution" TEXT,

    CONSTRAINT "PrayerReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerSkip" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "intercessorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrayerSkip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Book" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "amazonLink" TEXT NOT NULL,
    "category" TEXT,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "featuredOrder" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Book_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Concert" (
    "id" TEXT NOT NULL,
    "artist" TEXT NOT NULL,
    "tourName" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT,
    "country" TEXT NOT NULL,
    "ticketUrl" TEXT NOT NULL,
    "imageUrl" TEXT,
    "date" DATE NOT NULL,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "featuredOrder" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Concert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerseNote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "verseRef" TEXT NOT NULL,
    "verseText" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VerseNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Testimony" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "youtubeUrl" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Testimony_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestimonyLike" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "testimonyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TestimonyLike_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "testimonyId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "moderationStatus" "ModerationStatus" NOT NULL DEFAULT 'APPROVED',
    "moderationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_firebaseUid_key" ON "User"("firebaseUid");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");

-- CreateIndex
CREATE INDEX "DeviceToken_userId_idx" ON "DeviceToken"("userId");

-- CreateIndex
CREATE INDEX "Reflection_userId_createdAt_idx" ON "Reflection"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReflectionResponse_reflectionId_key" ON "ReflectionResponse"("reflectionId");

-- CreateIndex
CREATE INDEX "PrayerRequest_userId_createdAt_idx" ON "PrayerRequest"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PrayerMatch_requestId_idx" ON "PrayerMatch"("requestId");

-- CreateIndex
CREATE INDEX "PrayerMatch_intercessorUserId_idx" ON "PrayerMatch"("intercessorUserId");

-- CreateIndex
CREATE INDEX "PrayerReport_requestId_idx" ON "PrayerReport"("requestId");

-- CreateIndex
CREATE INDEX "PrayerReport_reporterId_idx" ON "PrayerReport"("reporterId");

-- CreateIndex
CREATE INDEX "PrayerReport_status_idx" ON "PrayerReport"("status");

-- CreateIndex
CREATE INDEX "PrayerReport_createdAt_idx" ON "PrayerReport"("createdAt");

-- CreateIndex
CREATE INDEX "PrayerSkip_intercessorUserId_createdAt_idx" ON "PrayerSkip"("intercessorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "PrayerSkip_requestId_idx" ON "PrayerSkip"("requestId");

-- CreateIndex
CREATE INDEX "Book_isFeatured_featuredOrder_idx" ON "Book"("isFeatured", "featuredOrder");

-- CreateIndex
CREATE INDEX "Book_category_idx" ON "Book"("category");

-- CreateIndex
CREATE INDEX "Concert_isFeatured_featuredOrder_idx" ON "Concert"("isFeatured", "featuredOrder");

-- CreateIndex
CREATE INDEX "Concert_date_idx" ON "Concert"("date");

-- CreateIndex
CREATE INDEX "Concert_artist_idx" ON "Concert"("artist");

-- CreateIndex
CREATE INDEX "Concert_country_idx" ON "Concert"("country");

-- CreateIndex
CREATE INDEX "VerseNote_userId_verseRef_idx" ON "VerseNote"("userId", "verseRef");

-- CreateIndex
CREATE INDEX "VerseNote_userId_createdAt_idx" ON "VerseNote"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Testimony_publishedAt_idx" ON "Testimony"("publishedAt");

-- CreateIndex
CREATE INDEX "Testimony_createdAt_idx" ON "Testimony"("createdAt");

-- CreateIndex
CREATE INDEX "TestimonyLike_testimonyId_idx" ON "TestimonyLike"("testimonyId");

-- CreateIndex
CREATE INDEX "TestimonyLike_userId_idx" ON "TestimonyLike"("userId");

-- CreateIndex
CREATE INDEX "TestimonyLike_createdAt_idx" ON "TestimonyLike"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TestimonyLike_userId_testimonyId_key" ON "TestimonyLike"("userId", "testimonyId");

-- CreateIndex
CREATE INDEX "Comment_testimonyId_moderationStatus_createdAt_idx" ON "Comment"("testimonyId", "moderationStatus", "createdAt");

-- CreateIndex
CREATE INDEX "Comment_userId_idx" ON "Comment"("userId");

-- CreateIndex
CREATE INDEX "Comment_moderationStatus_idx" ON "Comment"("moderationStatus");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeviceToken" ADD CONSTRAINT "DeviceToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reflection" ADD CONSTRAINT "Reflection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReflectionResponse" ADD CONSTRAINT "ReflectionResponse_reflectionId_fkey" FOREIGN KEY ("reflectionId") REFERENCES "Reflection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerRequest" ADD CONSTRAINT "PrayerRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerMatch" ADD CONSTRAINT "PrayerMatch_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrayerRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerMatch" ADD CONSTRAINT "PrayerMatch_intercessorUserId_fkey" FOREIGN KEY ("intercessorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerReport" ADD CONSTRAINT "PrayerReport_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrayerRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerReport" ADD CONSTRAINT "PrayerReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerSkip" ADD CONSTRAINT "PrayerSkip_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrayerRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerSkip" ADD CONSTRAINT "PrayerSkip_intercessorUserId_fkey" FOREIGN KEY ("intercessorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerseNote" ADD CONSTRAINT "VerseNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestimonyLike" ADD CONSTRAINT "TestimonyLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TestimonyLike" ADD CONSTRAINT "TestimonyLike_testimonyId_fkey" FOREIGN KEY ("testimonyId") REFERENCES "Testimony"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_testimonyId_fkey" FOREIGN KEY ("testimonyId") REFERENCES "Testimony"("id") ON DELETE CASCADE ON UPDATE CASCADE;

