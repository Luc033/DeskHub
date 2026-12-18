const { defaults, groups, destination } = require('./generated');
const { createHash } = require('node:crypto');
const icons = new Set(Object.values(groups).flatMap(Object.keys));
const byUrl = new Map(defaults.map((d) => [destination(d.value), d]));
const hash = (s) => createHash('sha256').update(s).digest('hex');
const fold = (s) => s?.normalize('NFC').toLowerCase();
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};

async function catalog(tx, userId) {
  const rows = await tx.emoji.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  });
  const visuals = await tx.emojiVisual.findMany({
    where: { userId },
    select: { destination: true, previewIcon: true, previewColor: true },
    orderBy: { digest: 'asc' },
  });
  const map = new Map(visuals.map((v) => [v.destination, v]));
  const personal = rows.filter((r) => !r.defaultKey);
  const represented = new Set(
    personal.map((r) => destination(r.value)).filter(Boolean),
  );
  const overrides = new Map(
    rows.filter((r) => r.defaultKey).map((r) => [r.defaultKey, r]),
  );
  const items = [
    ...personal,
    ...defaults.map((d) => {
      const override = overrides.get(d.defaultKey);
      return {
        ...d,
        revision: 0,
        ...override,
        id: 'default:' + d.defaultKey,
        customized: !!override,
        represented: represented.has(destination(override?.value ?? d.value)),
      };
    }),
  ].map((item) => {
    const url = destination(item.value),
      base = byUrl.get(url),
      visual = map.get(url) ?? base;
    return {
      ...item,
      destination: url,
      aliases: item.aliases ?? base?.aliases ?? '',
      matchedKey: base?.defaultKey,
      previewIcon: visual?.previewIcon ?? 'Image',
      previewColor: visual?.previewColor ?? 'neutral',
      configured: !!visual,
    };
  });
  return { items, visuals, version: hash(JSON.stringify([items, visuals])) };
}
function validate(input, old) {
  for (const [key, max] of [
    ['name', 120],
    ['value', 4096],
    ['command', 64],
  ]) {
    const val = input[key];
    if (old && val === old[key]) continue;
    if (typeof val === 'string' && key !== 'value' && /[\r\n]/.test(val))
      fail(422, 'Campo inválido: ' + key);
    if (key === 'command' && val === null) continue;
    if (
      typeof val !== 'string' ||
      !val.trim() ||
      val.length > max ||
      /[\x00-\x08\x0B\x0C\x0E-\x1F]|<\/?[a-z][^>]*>|javascript\s*:/i.test(
        val,
      ) ||
      !val.isWellFormed()
    )
      fail(422, 'Campo inválido: ' + key + ' (máximo ' + max + ').');
    if (key === 'command' && !/^[\p{L}\p{N}_.-]+$/u.test(val))
      fail(422, 'Comando inválido. Use letras, números, _, ponto ou hífen.');
  }
}
async function mutate(tx, userId, id, action, body = {}) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some(
      (k) =>
        ![
          'name',
          'value',
          'command',
          'previewIcon',
          'previewColor',
          'revision',
          'version',
        ].includes(k),
    )
  )
    fail(400, 'Campos desconhecidos.');
  // Serializa edições da mesma conta, inclusive em processos diferentes.
  await tx.$queryRaw`SELECT id FROM users WHERE id=${userId} FOR UPDATE`;
  const state = await catalog(tx, userId);
  const old = id ? state.items.find((i) => i.id === id) : null;
  if (id && !old) fail(404, 'Emoji não encontrado.');
  if (
    (body.version !== undefined && body.version !== state.version) ||
    (body.revision !== undefined && body.revision !== old?.revision)
  )
    fail(409, 'Catálogo alterado. Reabra o item antes de salvar.');
  const base = defaults.find((d) => d.defaultKey === old?.defaultKey);
  const reset = action === 'reset';
  const match = byUrl.get(old?.destination);
  if (reset && !base && !match) fail(422, 'Sem padrão correspondente.');
  const source =
    reset && base ? base : action === 'save' ? { ...old, ...body } : old;
  const data = {
    name: source.name,
    value: source.value,
    command:
      source.command === '' && old?.command !== ''
        ? null
        : (source.command ?? null),
  };
  validate(data, old);
  const url = destination(data.value);
  const others = state.items.filter((i) => i.id !== id && !i.archivedAt);
  if (
    action === 'save' &&
    data.command &&
    data.command !== old?.command &&
    others.some(
      (i) =>
        fold(i.command) === fold(data.command) &&
        (!i.defaultKey || i.destination !== url),
    )
  )
    fail(409, 'Comando já utilizado.');
  if (
    action === 'save' &&
    (body.previewIcon !== undefined || body.previewColor !== undefined)
  ) {
    if (
      !icons.has(body.previewIcon) ||
      typeof body.previewColor !== 'string' ||
      !/^(neutral|info|warning|danger|#[a-f0-9]{6})$/i.test(
        body.previewColor,
      ) ||
      (!body.previewColor.startsWith('#') &&
        body.previewColor !== body.previewColor.toLowerCase())
    )
      fail(422, 'Ícone ou cor inválidos.');
  }
  if (url && (reset || (action === 'save' && body.previewIcon !== undefined))) {
    if (url.length > 4096) fail(422, 'Destino muito longo.');
    const { previewIcon, previewColor } = reset ? (base ?? match) : body;
    const key = { userId, digest: hash(url) };
    const where = { userId_digest: key };
    const previous = await tx.emojiVisual.findUnique({ where });
    if (previous && previous.destination !== url)
      fail(409, 'Destino incompatível.');
    if (!previous && state.visuals.length >= 5000)
      fail(409, 'Limite de destinos atingido. Histórico preservado.');
    await tx.emojiVisual.upsert({
      where,
      create: { ...key, destination: url, previewIcon, previewColor },
      update: { previewIcon, previewColor },
    });
  }
  const archivedAt =
    action === 'archive'
      ? new Date()
      : action === 'restore' || (reset && base)
        ? null
        : (old?.archivedAt ?? null);
  const row = base
    ? await tx.emoji.findUnique({
        where: { userId_defaultKey: { userId, defaultKey: base.defaultKey } },
      })
    : old;
  if (reset && base) {
    // Remover só a sobrescrita virtual retornaria uma referência instável. Manter a linha e os valores canônicos.
    Object.assign(data, {
      name: base.name,
      command: base.command,
      value: base.value,
    });
  }
  return row
    ? tx.emoji.update({
        where: { id: row.id, userId },
        data: { ...data, archivedAt, revision: { increment: 1 } },
      })
    : tx.emoji.create({
        data: {
          ...data,
          userId,
          archivedAt,
          defaultKey: base?.defaultKey,
          revision: 1,
        },
      });
}
module.exports = { catalog, mutate };
