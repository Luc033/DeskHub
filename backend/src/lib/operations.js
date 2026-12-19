const fs = require('node:fs/promises');
const schema = {
  backup: ['ok','late','failed','invalid','missing'],
  storage: ['ok','critical','warning','unknown'],
  docker: ['ok','unknown'],
  tls: ['ok','warning','failed','unchecked']
};
function summarize(input, now = Date.now()) {
  const result = {};
  for (const [field, allowed] of Object.entries(schema)) {
    if (!allowed.includes(input[field])) return null;
    result[field] = input[field];
  }
  for (const field of ['checked','latest','restored']) {
    if (field !== 'checked' && input[field] === null) {
      result[field] = null;
      continue;
    }
    const value = input[field];
    if (typeof value !== 'string' || !value.endsWith('Z') ||
        !Number.isFinite(Date.parse(value)) || Date.parse(value) > now) return null;
    result[field] = new Date(value).toISOString();
  }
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
  } catch { return null; }
}
module.exports = { readReport, summarize };
