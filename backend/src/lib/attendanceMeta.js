const { pendingBindings, checkSpans, resolve, ensure, editors, idOK } = require('./engine.mjs');
module.exports = function validMeta(data, previous, finalize = false, inspect) {
  try {
    if (data.clientName != null)
      ensure(
        typeof data.clientName === 'string' &&
          data.clientName.length <= 160 &&
          !/[\r\n]/.test(data.clientName),
      );
    const raw = data.automationMeta === undefined ? previous?.automationMeta : data.automationMeta;
    if (!raw) return !previous?.automationMeta;
    ensure(raw.length <= 900000);
    const meta = JSON.parse(raw);
    ensure(
      meta.version === 1 &&
        typeof meta.agent === 'string' &&
        Number.isFinite(Date.parse(meta.opened)) &&
        typeof meta.zone === 'string',
    );
    new Intl.DateTimeFormat('pt-BR', { timeZone: meta.zone });
    if (previous?.automationMeta) {
      const before = JSON.parse(previous.automationMeta);
      ensure(['agent', 'opened', 'zone'].every((k) => before[k] === meta[k]));
    }
    ensure(Array.isArray(meta.ran) && meta.ran.length <= 1000 && meta.ran.every(idOK));
    for (const key of Object.keys(meta))
      ensure(
        [
          'version',
          'agent',
          'opened',
          'zone',
          'ran',
          'tratativa',
          'notes',
          'dynamic',
          'models',
          'manual',
          'snapshot',
        ].includes(key),
      );
    if (meta.dynamic != null) {
      const d = meta.dynamic;
      ensure(
        Object.keys(d).every((k) =>
          ['entry', 'flow', 'revision', 'field', 'source', 'values'].includes(k),
        ),
      );
      ensure(d.revision == null || Number.isSafeInteger(d.revision));
      ensure(idOK(d.flow) && Array.isArray(d.values) && d.values.length <= 50);
      if (d.field != null) {
        ensure(['clientName', 'descricao', 'cnpj', 'ticket'].includes(d.field) && idOK(d.entry));
        ensure(d.source === null || typeof d.source === 'string');
        if (finalize) ensure(d.source === (data[d.field] ?? previous?.[d.field] ?? ''));
      }
      const ids = new Set();
      for (const v of d.values) {
        ensure(
          idOK(v.id) &&
            !ids.has(v.id) &&
            typeof v.text === 'string' &&
            v.text.length <= 100000 &&
            Array.isArray(v.spans),
        );
        ids.add(v.id);
        checkSpans(v.text, v.spans);
      }
      pendingBindings(d.values);
      if (d.values.some((v) => v.spans.length)) inspect?.(d.values);
    }
    if (meta.models)
      ensure(
        Object.entries(meta.models).every(([k, v]) => editors.includes(k) && typeof v === 'string'),
      );
    if (meta.manual)
      ensure(
        Object.entries(meta.manual).every(
          ([k, v]) => editors.includes(k) && typeof v === 'boolean',
        ),
      );
    for (const key of editors) {
      const text = data[key] === undefined ? previous?.[key] || '' : data[key] || '';
      ensure(Array.isArray(meta[key]));
      checkSpans(text, meta[key]);
      if (finalize) {
        const frozen = meta.snapshot;
        ensure(Object.entries(frozen.values).every(([k, v]) => idOK(k) && typeof v === 'string'));
        ensure(resolve(text, meta[key], frozen.values) === frozen[key]);
      } else ensure(!meta.snapshot);
    }
    return true;
  } catch {
    return false;
  }
};

// Only linked publications need the Studio definitions to trace composed variables.
module.exports.forUser = async function (db, userId, data, previous, finalize) {
  let entries;
  if (!module.exports(data, previous, finalize, (values) => { entries = values; })) return false;
  if (!entries) return true;
  const studio = await db.automationStudio.findUnique({
    where: { userId },
    select: { configuration: true },
  });
  try {
    pendingBindings(entries, studio?.configuration?.vars || []);
    return true;
  } catch {
    return false;
  }
};
