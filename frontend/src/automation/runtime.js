import { apiCall, sessionMarker } from '../lib/api.js';
import { limits as L } from './engine.js';
import { createLookup, keyOf } from './dataflow.ts';
import { Budget, fault } from './budget.js';

const recent = [];
const failures = new Map();
const blocked = new Map();
export const browserMetrics = () => recent.filter((r) => r.session === sessionMarker());
export function resumeFlow(key) {
  blocked.delete(key);
  failures.delete(key);
}
function attemptKey(flow) {
  return sessionMarker() + ':' + flow;
}
export function checkFlows(flows) {
  for (const flow of flows) {
    const key = attemptKey(flow.id);
    if (blocked.get(key) > performance.now())
      throw Object.assign(
        fault('blocked', 'Pausada por falhas repetidas durante um minuto. Revise o fluxo.'),
        { key },
      );
  }
}
function recordFailure(flow) {
  const key = attemptKey(flow);
  const now = performance.now();
  const list = (failures.get(key) || []).filter((t) => now - t < L.window);
  list.push(now);
  if (list.length > L.failures) list.shift();
  if (failures.size >= L.samples && !failures.has(key)) resumeFlow(failures.keys().next().value);
  failures.set(key, list);
  if (list.length >= L.failures) {
    blocked.set(key, now + L.window);
    return key;
  }
}
export function newRun(editor, source, display) {
  const controller = new AbortController();
  const { signal } = controller;
  const meter = new Budget({ remote: true, signal });
  let identity;
  const marker = sessionMarker();
  const cache = new Map();
  let token;
  const cancel = () => controller.abort(fault('cancelled', 'Execução cancelada.'));
  globalThis.window?.addEventListener('deskhub:pause', cancel, { signal });
  const onSession = () => {
    if (marker !== sessionMarker()) cancel();
  };
  globalThis.window?.addEventListener('pagehide', cancel, { signal });
  globalThis.window?.addEventListener('deskhub:session', onSession, { signal });
  const show = (state, detail, extra) => display({ state, detail, flow:meter.flow, node: meter.node, elapsedMs: Math.round(meter.clock() - meter.start), ...extra });
  async function send(action, extra = {}, ms = L.backend) {
    const release = action === 'release';
    if (marker !== sessionMarker()) throw fault('cancelled', 'Sessão alterada.');
    if (!release) meter.check();
    const timer = new AbortController();
    const timeout = setTimeout(() => timer.abort(), release ? ms : Math.min(ms, meter.remaining()));
    const start = performance.now();
    try {
      const response = await apiCall('/api/studio/runtime/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-DeskHub-Runtime':'2' },
        signal: release ? timer.signal : AbortSignal.any([signal, timer.signal]),
        body: JSON.stringify({ ...identity, token, ...extra }),
      });
      const data = await response.json();
      if (!response.ok) throw fault(data.code || 'failed', data.error || 'Operação indisponível.');
      if (data.token) token = data.token;
      if (!release && (data.protocol !== 2 || (data.lib && data.lib.version !== 1)))
        throw fault('contract','Versões incompatíveis. Atualize o DeskHub.');
      if (!release) {
        meter.check();
        meter.charge(data);
      }
      return data;
    } catch (error) {
      if (timer.signal.aborted) throw fault('timeout', 'Tempo limite excedido.');
      if (!release) signal.throwIfAborted();
      throw error;
    } finally {
      clearTimeout(timeout);
      meter.io += performance.now() - start;
    }
  }
  return {
    source,
    meter,
    cancel,
    show,
    async begin(trigger, key, type, owner) {
      // Use the revision acknowledged by an in-flight autosave, without cancelling its write.
      if (trigger !== 'load') await this.settle();
      identity = editor.identity();
      const { lib } = await send(
        trigger === 'load' ? 'load' : 'start',
        { eventId: crypto.randomUUID(), trigger, key: String(key?.id ?? key ?? ''), type, owner },
        L.hub,
      );
      return lib;
    },
    async lookup(node, input) {
      const command = keyOf(input),
        kind = node.entity,
        k = kind + ':' + command;
      if (!cache.has(k)) {
        show('io', 'Consultando o Hub');
        const { hub } = await send('lookup', { kind, command }, L.hub);
        cache.set(k, createLookup({ hub, bindings: this.bindings }));
        show('running', 'Executando');
      }
      return cache.get(k)(node, input);
    },
    async settle() {
      meter.check();
      await new Promise((resolve, reject) => {
        let timer;
        const end = (error) => {
          clearTimeout(timer);
          signal.removeEventListener('abort', abort);
          if (error) reject(error);
          else resolve();
        };
        const abort = () => end(signal.reason);
        signal.addEventListener('abort', abort, { once: true });
        timer = setTimeout(
          () => end(fault('timeout', 'A gravação ainda não terminou.')),
          Math.min(L.backend, meter.remaining()),
        );
        editor.settled().then(
          () => end(),
          () => end(fault('stale', 'Revise a gravação antes de executar.')),
        );
      });
    },
    async verify(commit = false) {
      await this.settle();
      await send('verify', { commit });
      meter.check();
    },
    confirm(detail) {
      meter.check();
      return new Promise((resolve, reject) => {
        const done = (ok) => {
          clearTimeout(timer);
          signal.removeEventListener('abort', abort);
          if (ok) resolve();
          else reject(signal.reason || fault('timeout', 'Tempo para confirmação esgotado.'));
        };
        const abort = () => done(false);
        const timer = setTimeout(abort, meter.remaining());
        signal.addEventListener('abort', abort, { once: true });
        show('confirm', detail, { accept: () => {done(true);show('running','Validando alteração')} });
      });
    },
    async finish(state, label) {
      globalThis.window?.removeEventListener('deskhub:pause', cancel);
      globalThis.window?.removeEventListener('pagehide', cancel);
      globalThis.window?.removeEventListener('deskhub:session', onSession);
      const { flow } = meter;
      let key;
      if (flow && ['timeout', 'limit', 'fault'].includes(state)) key = recordFailure(flow);
      if (token) {
        recent.push({ ...meter.summary(), state, flow, session: marker });
        if (recent.length > L.samples) recent.shift();
      }
      cache.clear();
      if (key) show('blocked', 'Pausada por um minuto após três falhas graves.', { key });
      else if (state !== 'blocked') show(state, label);
      if (token)
        await send('release', { state }, 1500).catch(() => {
          /* server expiry is authoritative */
        });
    },
  };
}
