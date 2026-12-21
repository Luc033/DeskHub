import { limits } from './engine.js';

const encoder = new TextEncoder();
export function fault(code, message) {
  return Object.assign(new Error(message), { code });
}
export class Budget {
  constructor({ clock, remote = false, signal } = {}) {
    // performance.now can stop during system sleep on some platforms.
    const wall = Date.now(),
      mono = performance.now();
    this.clock = clock ?? (() => Math.max(performance.now(), mono + Date.now() - wall));
    this.costs = new Map();
    this.remote = remote;
    this.signal = signal;
    this.start = this.slice = this.clock();
    this.wait = this.io = this.steps = this.bytes = 0;
  }
  remaining() {
    const elapsed = this.clock() - this.start;
    return Math.min(limits.total - elapsed, limits.active - elapsed + this.wait);
  }
  check() {
    this.signal?.throwIfAborted();
    if (this.remaining() <= 0) throw fault('timeout', 'Tempo limite excedido.');
  }
  mark(flow) {
    const now = this.clock() - this.wait;
    if (this.tracking)
      this.costs.set(
        this.tracking,
        (this.costs.get(this.tracking) || 0) + Math.max(0, now - this.since),
      );
    this.since = now;
    this.tracking = flow;
  }
  step(flow, node) {
    this.flow = flow.id;
    this.node = node.id;
    this.check();
    if (++this.steps > limits.steps) throw fault('limit', 'Limite cumulativo de passos atingido.');
  }
  charge(...values) {
    for (const value of values) {
      const text = typeof value === 'string' ? value : JSON.stringify(value ?? null);
      if (
        text.length > limits.bytes - this.bytes ||
        (this.bytes += encoder.encode(text).length) > limits.bytes
      )
        throw fault('limit', 'Limite de dados intermediários atingido.');
    }
  }
  summary() {
    this.mark(null);
    const elapsed = this.clock() - this.start;
    return {
      costs: [...this.costs],
      steps: this.steps,
      bytes: this.bytes,
      wait: this.wait,
      io: this.io,
      elapsed,
      active: elapsed - this.wait,
    };
  }
}
export function pause(ms, signal) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
}
