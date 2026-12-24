CREATE TABLE "ResourcePackage" (
 "id" TEXT PRIMARY KEY,
 "ownerId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "name" TEXT NOT NULL, "description" TEXT NOT NULL, "version" TEXT NOT NULL,
 "publication" BOOLEAN NOT NULL DEFAULT false, "audience" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 "available" BOOLEAN NOT NULL DEFAULT true, "manifest" JSONB NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "ResourcePackage_ownerId_publication_idx" ON "ResourcePackage"("ownerId","publication");
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='deskhub_app') THEN
  GRANT SELECT, INSERT, UPDATE, DELETE ON "ResourcePackage" TO deskhub_app;
 END IF;
END $$;
