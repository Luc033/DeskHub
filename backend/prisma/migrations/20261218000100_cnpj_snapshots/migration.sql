-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "cnpjComplement" BOOLEAN,
ADD COLUMN     "cnpjSnapshotAttachedAt" TIMESTAMP(3),
ADD COLUMN     "cnpjSnapshotId" UUID;

-- CreateTable
CREATE TABLE "CnpjSnapshot" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "cnpj" VARCHAR(14) NOT NULL,
    "payload" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "provider" TEXT NOT NULL DEFAULT 'BrasilAPI',
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "CnpjSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CnpjMiss" (
    "userId" TEXT NOT NULL,
    "cnpj" VARCHAR(14) NOT NULL,
    "retryAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CnpjMiss_pkey" PRIMARY KEY ("userId","cnpj")
);

-- CreateTable
CREATE TABLE "CnpjGovernor" (
    "id" INTEGER NOT NULL,
    "attempts" JSONB NOT NULL DEFAULT '[]',
    "lease" TEXT,
    "leaseUntil" TIMESTAMP(3),
    "pausedUntil" TIMESTAMP(3),
    "failures" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 0,
    "failedAt" TIMESTAMP(3),

    CONSTRAINT "CnpjGovernor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CnpjSnapshot_userId_cnpj_fetchedAt_idx" ON "CnpjSnapshot"("userId", "cnpj", "fetchedAt");

-- CreateIndex
CREATE INDEX "CnpjSnapshot_fetchedAt_idx" ON "CnpjSnapshot"("fetchedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CnpjSnapshot_id_userId_key" ON "CnpjSnapshot"("id", "userId");

-- CreateIndex
CREATE INDEX "CnpjMiss_retryAt_idx" ON "CnpjMiss"("retryAt");

-- CreateIndex
CREATE INDEX "Attendance_cnpjSnapshotId_userId_idx" ON "Attendance"("cnpjSnapshotId", "userId");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_cnpjSnapshotId_userId_fkey" FOREIGN KEY ("cnpjSnapshotId", "userId") REFERENCES "CnpjSnapshot"("id", "userId") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "CnpjSnapshot" ADD CONSTRAINT "CnpjSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CnpjMiss" ADD CONSTRAINT "CnpjMiss_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


INSERT INTO "CnpjGovernor" ("id") VALUES (1);
CREATE FUNCTION dh_snapshot_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Snapshot imutável';
END;
$$;
CREATE TRIGGER dh_snapshot_immutable BEFORE UPDATE ON "CnpjSnapshot"
FOR EACH ROW EXECUTE FUNCTION dh_snapshot_immutable();
