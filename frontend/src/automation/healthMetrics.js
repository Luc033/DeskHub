export function summarize(rows) {
  if (!rows?.length) return null;
  const times = rows
    .map((row) => row.ms ?? row.elapsed)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const count = (state) => rows.filter((row) => row.state === state).length;
  return {
    total: rows.length,
    mean: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
    p95: times[Math.ceil(times.length * 0.95) - 1],
    max: times.at(-1),
    failed: count('failed') + count('fault'),
    timeout: count('timeout'),
    limit: count('limit'),
    cancelled: count('cancelled'),
  };
}

export function topCosts(rows) {
  const costs = new Map();
  for (const row of rows)
    for (const [id, ms] of row.costs || [])
      if (id && Number.isFinite(ms)) costs.set(id, (costs.get(id) || 0) + ms);
  return [...costs].sort((a, b) => b[1] - a[1]).slice(0, 3);
}

export function sumSamples(rows, key) {
  return rows?.length && rows.every((row) => Number.isFinite(row[key]))
    ? rows.reduce((total, row) => total + row[key], 0)
    : null;
}
