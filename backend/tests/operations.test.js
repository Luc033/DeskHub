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

test('v2 preserva verificações independentes sem aceitar dados privados', () => {
  const checked = new Date().toISOString();
  const data = summarize({
    version: 2,
    checked,
    latest: 'erro',
    backup: 'ok',
    storage: 'critical',
    tls: 'ok',
    docker: 'privado',
    success: { tls: checked, docker: 'privado' },
  });
  assert.equal(data.backup, 'missing');
  assert.equal(data.docker, 'unknown');
  assert.equal(data.storage, 'critical');
  assert.equal(data.tls, 'ok');
  assert.deepEqual(data.success, { tls: checked });
  assert.equal(summarize(null), null);
});

test('Telemetria sanitizada, com expiração e falhas isoladas', () => {
  const { telemetry } = require('../src/lib/telemetry');
  const now = Date.now(),
    at = new Date(now).toISOString();
  const input = {
    version: 1,
    checked: at,
    metrics: {
      cpu: { at, value: { percent: 150 } },
      network: { at, value: { rx: 1, tx: 2, path: 'private' } },
    },
  };
  assert.deepEqual(telemetry(input, now).metrics, { network: { at, value: { rx: 1, tx: 2 } } });
  assert.equal(telemetry(input, now + 180001).stale, true);
  assert.equal(telemetry({}), null);
});

test('Falha de cache Docker não invalida os demais serviços', () => {
  const checked = new Date().toISOString();
  const o = summarize({
    checked,
    version: 2,
    docker: 'cacheUnavailable',
    tls: 'ok',
    storage: 'warning',
    backup: 'missing',
  });
  assert.equal(o.docker, 'cacheUnavailable');
  assert.equal(o.tls, 'ok');
  assert.equal(o.storage, 'warning');
});
