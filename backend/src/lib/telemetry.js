const fs = require('node:fs/promises');
const { z } = require('zod');
const amount = z.number().nonnegative().max(1e13),
  percent = amount.max(100);
const space = z.object({ total: amount.positive(), free: amount });
const metrics = {
  cpu: z.object({
    percent,
    mhz: amount,
    model: z
      .string()
      .max(128)
      .regex(/^[\p{L}\d\s()@.\-+,®™]+$/u),
  }),
  memory: space.extend({ uptime: amount }).refine((d) => d.free <= d.total),
  disks: z
    .array(
      space
        .extend({ scopes: z.array(z.enum(['Projeto', 'Windows', 'Backups'])).max(3) })
        .refine((d) => d.free <= d.total),
    )
    .min(1)
    .max(3),
  network: z.object({ rx: amount, tx: amount }),
  latency: amount,
  gpu: percent,
  temp: amount.positive().max(130),
  docker: z.object({ count: amount.int().positive(), percent: amount, memory: amount }),
};
function telemetry(input, now = Date.now()) {
  const time = z.iso.datetime().refine((v) => Date.parse(v) <= now);
  if (input?.version !== 1 || !time.safeParse(input.checked).success) return null;
  const result = {
    checked: input.checked,
    stale: now - Date.parse(input.checked) > 120000,
    metrics: {},
    history: [],
  };
  for (const [key, value] of Object.entries(metrics)) {
    const v = z.object({ at: time, value }).safeParse(input.metrics?.[key]);
    if (
      v.success &&
      now - Date.parse(v.data.at) < ({ cpu: 60, memory: 60, network: 90 }[key] || 180) * 1000
    )
      result.metrics[key] = v.data;
  }
  for (const p of Array.isArray(input.history) ? input.history.slice(-30) : []) {
    const v = z.object({ at: time, cpu: percent.nullable(), ram: amount.nullable() }).safeParse(p);
    if (v.success) result.history.push(v.data);
  }
  return result;
}
async function readTelemetry() {
  const path = '/run/deskhub-report/telemetry.json';
  try {
    const info = await fs.lstat(path);
    if (info.isFile() && info.size <= 32768)
      return telemetry(JSON.parse(await fs.readFile(path, 'utf8')));
  } catch {
    return null;
  }
  return null;
}
module.exports = { telemetry, readTelemetry };
