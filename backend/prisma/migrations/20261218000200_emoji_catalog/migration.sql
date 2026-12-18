BEGIN;
ALTER TABLE "Emoji"
  ADD COLUMN "archivedAt" TIMESTAMP(3),
  ADD COLUMN "defaultKey" TEXT,
  ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

-- NULL não colide com outros NULLs, inclusive nos cadastros legados.
CREATE UNIQUE INDEX "Emoji_userId_defaultKey_key" ON "Emoji" ("userId", "defaultKey");
CREATE INDEX "Emoji_userId_archivedAt_idx" ON "Emoji" ("userId", "archivedAt");

CREATE TABLE "EmojiVisual" (
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "digest" CHAR(64) NOT NULL,
  "destination" TEXT NOT NULL,
  "previewIcon" TEXT NOT NULL,
  "previewColor" TEXT NOT NULL,
  PRIMARY KEY ("userId", "digest")
);
COMMIT;
