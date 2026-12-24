const fs = require('node:fs/promises');
const schema = {
  backup: ['ok', 'late', 'failed', 'invalid', 'missing'],
  storage: ['ok', 'critical', 'warning', 'unknown'],
  docker: ['ok', 'unknown','cacheUnavailable','timeout','failed'],
  tls: ['ok', 'warning', 'failed', 'unchecked'],
};
function summarize(input, now = Date.now()) {
  if (!input || typeof input !== 'object') return null;
  const independent = input.version === 2;
  const result = {};
  if (independent) result.success = {};
  for (const [field, allowed] of Object.entries(schema)) {
    if (!allowed.includes(input[field]) && !independent) return null;
    result[field] = allowed.includes(input[field]) ? input[field] : 'unknown';
    const last = input.success?.[field];
    if (independent && typeof last === 'string' && last.endsWith('Z') && Date.parse(last) <= Date.parse(input.checked))
      result.success[field] = new Date(last).toISOString();
  }
  for (const field of ['checked', 'latest', 'restored']) {
    if (field !== 'checked' && input[field] === null) {
      result[field] = null;
      continue;
    }
    const value = input[field];
    if (
      typeof value !== 'string' ||
      !value.endsWith('Z') ||
      !Number.isFinite(Date.parse(value)) ||
      Date.parse(value) > now
    ) {
      if (field === 'checked' || !independent) return null;
      result[field] = null;
      continue;
    }
    result[field] = new Date(value).toISOString();
  }
  const scopes = { Windows: 'Windows', Projeto: 'Projeto', Backups: 'Backups' };
  if (Array.isArray(input.disks))
    result.disks = input.disks
      .filter(
        (d) =>
          d &&
          Object.hasOwn(scopes, d.scope) &&
          [d.total, d.free, d.used].every(Number.isFinite) &&
          d.total > 0 &&
          d.free >= 0 &&
          d.free <= d.total &&
          d.used >= 0 &&
          d.used <= 100,
      )
      .slice(0, 3)
      .map(({ scope, free, total, used }) => ({ scope: scopes[scope], free, total, used }));
  const categories = {
    Images: 'Imagens',
    Containers: 'Contêineres',
    'Local Volumes': 'Volumes',
    'Build Cache': 'Cache',
  };
  if (Array.isArray(input.usage))
    result.usage = input.usage
      .filter(
        (x) =>
          x &&
          Object.hasOwn(categories, x.category) &&
          typeof x.size === 'string' &&
          /^\d{1,12}(?:\.\d{1,6})?[kMGT]?B$/.test(x.size),
      )
      .slice(0, 4)
      .map((x) => categories[x.category] + ' ' + x.size);
  const hours = 26 * 3600000;
  result.stale = now - Date.parse(result.checked) > hours;
  if (result.backup === 'ok' && (!result.latest || now - Date.parse(result.latest) > hours))
    result.backup = result.latest ? 'late' : 'missing';
  return result;
}
async function readReport() {
  const file = '/run/deskhub-report/status.json';
  try {
    const stat = await fs.lstat(file);
    if (!stat.isFile() || stat.size > 4096) return null;
    return summarize(JSON.parse(await fs.readFile(file, 'utf8')));
  } catch {
    return null;
  }
}
module.exports = { readReport, summarize };
