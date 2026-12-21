const test = require('node:test');
const assert = require('node:assert/strict');
const { summarize } = require('../src/lib/operations');
test('Diagnóstico não expõe dados extras e identifica relatório antigo ou inválido', () => {
  const now = Date.now();
  const iso = new Date(now).toISOString();
  const input = {
    checked: iso,
    latest: iso,
    restored: null,
    backup: 'ok',
    storage: 'warning',
    docker: 'unknown',
    tls: 'ok',
  };
  assert.deepEqual(summarize({ ...input, extra: 'private' }, now), { ...input, stale: false });
  const metrics = summarize(
    {
      ...input,
      disks: [
        { scope: 'Windows', total: 100, free: 10, used: 90, path: 'private' },
        { scope: 'private' },
      ],
      usage: [
        { category: 'Images', size: '2.7GB' },
        { category: 'Containers', size: 'private' },
      ],
    },
    now,
  );
  assert.deepEqual(metrics.disks, [{ scope: 'Windows', total: 100, free: 10, used: 90 }]);
  assert.deepEqual(metrics.usage, ['Imagens 2.7GB']);
  const old = summarize(input, now + 27 * 3600000);
  assert.equal(old.stale, true);
  assert.equal(old.backup, 'late');
  assert.equal(summarize({ ...input, checked: 'invalid' }), null);
  assert.equal(summarize({ ...input, tls: 'other' }), null);
  assert.equal(summarize({ ...input, latest: null }).backup, 'missing');
});
