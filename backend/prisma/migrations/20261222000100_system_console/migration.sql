BEGIN;
-- CreateTable
CREATE TABLE "ConsolePreference" (
    "userId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "kind" TEXT NOT NULL DEFAULT 'system',
    "minutes" INTEGER NOT NULL DEFAULT 5,
    "days" INTEGER NOT NULL DEFAULT 14,
    "abbreviated" BOOLEAN NOT NULL DEFAULT false,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "currentId" INTEGER,
    "token" TEXT,
    "until" TIMESTAMP(3),
    "confirmed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ConsolePreference_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "BibleTranslation" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "edition" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "license" TEXT NOT NULL,
    "attribution" TEXT NOT NULL,

    CONSTRAINT "BibleTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BibleVerse" (
    "id" SERIAL NOT NULL,
    "translationId" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "bookName" TEXT NOT NULL,
    "chapter" INTEGER NOT NULL,
    "verse" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "BibleVerse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BibleHistory" (
    "userId" TEXT NOT NULL,
    "verseId" INTEGER NOT NULL,
    "firstAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "BibleHistory_pkey" PRIMARY KEY ("userId","verseId")
);

-- CreateTable
CREATE TABLE "BibleControl" (
    "id" INTEGER NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "revision" INTEGER NOT NULL DEFAULT 0,
    "stats" JSONB NOT NULL DEFAULT '{}',
    "day" TEXT NOT NULL DEFAULT '',
    "calls" INTEGER NOT NULL DEFAULT 0,
    "lease" TEXT,
    "leaseUntil" TIMESTAMP(3),
    "lastCall" TIMESTAMP(3),
    "localHits" INTEGER NOT NULL DEFAULT 0,
    "misses" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BibleControl_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BibleTranslation_name_edition_key" ON "BibleTranslation"("name", "edition");

-- CreateIndex
CREATE INDEX "BibleVerse_translationId_enabled_id_idx" ON "BibleVerse"("translationId", "enabled", "id");

-- CreateIndex
CREATE INDEX "BibleVerse_text_idx" ON "BibleVerse" USING GIN ("text" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "BibleVerse_translationId_bookId_chapter_verse_key" ON "BibleVerse"("translationId", "bookId", "chapter", "verse");

-- CreateIndex
CREATE INDEX "BibleHistory_userId_lastAt_idx" ON "BibleHistory"("userId", "lastAt");

-- AddForeignKey
ALTER TABLE "ConsolePreference" ADD CONSTRAINT "ConsolePreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsolePreference" ADD CONSTRAINT "ConsolePreference_currentId_fkey" FOREIGN KEY ("currentId") REFERENCES "BibleVerse"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BibleVerse" ADD CONSTRAINT "BibleVerse_translationId_fkey" FOREIGN KEY ("translationId") REFERENCES "BibleTranslation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BibleHistory" ADD CONSTRAINT "BibleHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BibleHistory" ADD CONSTRAINT "BibleHistory_verseId_fkey" FOREIGN KEY ("verseId") REFERENCES "BibleVerse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "BibleControl" ("id") VALUES (1);
ALTER TABLE "ConsolePreference" ADD CONSTRAINT console_intervals CHECK (
 "minutes" IN (1,3,5,10,15,30,60) AND "days" IN (1,7,14,30,60,90) AND "kind" IN ('system','bible')
);
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='deskhub_app') THEN
  GRANT SELECT, INSERT, UPDATE ON "BibleControl","BibleTranslation","BibleVerse","ConsolePreference","BibleHistory" TO deskhub_app;
  GRANT USAGE ON SEQUENCE "BibleVerse_id_seq" TO deskhub_app;
 END IF;
END $$;
COMMIT;
