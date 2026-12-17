const test = require('node:test');
const assert = require('node:assert/strict');
const { classify } = require('../scripts/check-tratativa');

const fields = ['defaultTratativaPhone', 'defaultTratativaTicket'].map((column_name) => ({
  column_name,
  data_type: 'text',
  is_nullable: 'YES',
  column_default: null,
  domain_name: null,
  is_generated: 'NEVER',
}));
const applied = { finished_at: new Date(), checksum: 'synthetic' };
const state = { users: true, history: true, fields, records: [], checksum: applied.checksum };

test('instalações novas e upgrades sem colunas podem aplicar o SQL original', () => {
  assert.equal(classify({ ...state, users: false, history: false, fields: [] }), 'PENDING');
  assert.equal(classify({ ...state, fields: [] }), 'PENDING');
  assert.equal(classify({ ...state, records: [applied] }), 'APPLIED');
});

test('bloqueia reaplicação, histórico irregular e divergência de checksum', () => {
  assert.equal(classify(state), 'REVIEW_BASELINE');
  assert.equal(classify({ ...state, history: false }), 'NO_BASELINE');
  assert.equal(classify({ ...state, records: [{ finished_at: null }] }), 'HISTORY_CONFLICT');
  assert.equal(classify({ ...state, records: [applied], checksum: 'changed' }), 'CHECKSUM_CONFLICT');
  for (const partial of [[], fields.slice(1), [fields[0], { ...fields[1], data_type: 'integer' }]]) {
    assert.equal(classify({ ...state, fields: partial, records: [applied] }), 'SCHEMA_CONFLICT');
    if (partial.length) assert.equal(classify({ ...state, fields: partial }), 'SCHEMA_CONFLICT');
  }
});

test('SQL histórico permanece em LF e conserva os 137 bytes originais', () => {
  const { name, expectedChecksum } = require('../scripts/check-tratativa');
  const filename = require('node:path').join(
    __dirname,
    '..',
    'prisma',
    'migrations',
    name,
    'migration.sql',
  );
  const sql = require('node:fs').readFileSync(filename);
  assert.equal(sql.length, 137);
  assert.equal(sql.includes(13), false);
  assert.equal(require('node:crypto').createHash('sha256').update(sql).digest('hex'), expectedChecksum);
});
