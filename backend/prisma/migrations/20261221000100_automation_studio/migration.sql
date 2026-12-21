BEGIN;
ALTER TABLE "Attendance" ADD COLUMN "clientName" VARCHAR(160), ADD COLUMN "automationMeta" TEXT;
CREATE TABLE "AutomationStudio" (
 "userId" TEXT PRIMARY KEY REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE,
 revision INTEGER NOT NULL DEFAULT 1, configuration JSONB NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL
);
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='deskhub_app') THEN
  GRANT SELECT, INSERT, UPDATE ON "AutomationStudio" TO deskhub_app;
 END IF;
END $$;
COMMIT;
