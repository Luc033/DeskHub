ALTER TABLE "AuthSession" ADD COLUMN "client" TEXT;
CREATE TABLE "SecurityEvent" (
 "id" TEXT PRIMARY KEY,
 "actor" TEXT,
 "kind" TEXT NOT NULL,
 "success" BOOLEAN NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "SecurityEvent_createdAt_idx" ON "SecurityEvent"("createdAt");
