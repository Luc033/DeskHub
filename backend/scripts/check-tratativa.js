const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const name = '20260612120000_add_user_tratativa_preferences';
const expectedChecksum = 'd31654933a777181d2a1f6282a84cf92400196ae8bd9dd62e9b1d5f1b639cfa1';
const columns = ['defaultTratativaPhone', 'defaultTratativaTicket'];

function classify({ users, history, fields, records, checksum }) {
  if (records.some((row) => !row.finished_at) || records.length > 1) return 'HISTORY_CONFLICT';
  const complete =
    fields.length === columns.length &&
    columns.every((key) =>
      fields.some(
        (field) =>
          field.column_name === key &&
          field.data_type === 'text' &&
          field.is_nullable === 'YES' &&
          field.column_default === null &&
          field.domain_name === null &&
          field.is_generated === 'NEVER',
      ),
    );
  if (records.length) {
    if (!complete) return 'SCHEMA_CONFLICT';
    return records[0].checksum === checksum ? 'APPLIED' : 'CHECKSUM_CONFLICT';
  }
  if (users && !history) return 'NO_BASELINE';
  if (fields.length === 0) return 'PENDING';
  return complete ? 'REVIEW_BASELINE' : 'SCHEMA_CONFLICT';
}

async function inspect(db, checksum) {
  const [tables] = await db.$queryRaw`
    SELECT to_regclass(format('%I.users', current_schema())) IS NOT NULL AS users,
           to_regclass(format('%I._prisma_migrations', current_schema())) IS NOT NULL AS history`;
  const fields = await db.$queryRaw`
    SELECT column_name, data_type, is_nullable, column_default, domain_name, is_generated
    FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'users'
      AND column_name IN ('defaultTratativaPhone', 'defaultTratativaTicket')`;
  const records = tables.history
    ? await db.$queryRaw`
    SELECT checksum, finished_at FROM "_prisma_migrations"
    WHERE migration_name = ${name} AND rolled_back_at IS NULL`
    : [];
  return classify({ ...tables, fields, records, checksum });
}

async function main() {
  const file = join(__dirname, '..', 'prisma', 'migrations', name, 'migration.sql');
  const checksum = createHash('sha256').update(readFileSync(file)).digest('hex');
  if (checksum !== expectedChecksum) {
    console.error('CHECKSUM_CONFLICT — arquivo histórico divergente. Deploy interrompido.');
    process.exitCode = 1;
    return;
  }
  const db = require('../src/lib/prisma');
  try {
    const status = await inspect(db, checksum);
    console.log(name, checksum, status);
    if (!['APPLIED', 'PENDING'].includes(status)) {
      console.error('Deploy interrompido. Confira o histórico e as colunas conforme o README.');
      process.exitCode = 1;
    }
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module)
  main().catch((error) => {
    console.error('Não foi possível conferir a migration de tratativas.', error.code);
    process.exitCode = 1;
  });

module.exports = { classify, inspect, name, expectedChecksum };
