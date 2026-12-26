import { engine, searchRow } from './terms.js';
let serial = 0;
function start() {
  return new Worker(new URL('./search.worker.js', import.meta.url), { type: 'module' });
}
export function sessionIndex(data, notify, create = start) {
  const session = ++serial;
  let worker,
    disposed = false,
    local,
    request = 0,
    fields = [],
    timer,
    query = '',
    ready = false;
  function post(message) {
    const payload = { ...message, request, session };
    if (local) {
      const hits = local(payload);
      if (payload.type !== 'append') receive({ ...payload, hits });
    } else {
      try {
        worker.postMessage(payload);
      } catch {
        fallback();
      }
    }
  }
  function receive(msg) {
    if (disposed || msg.session !== session) return;
    if (msg.type === 'ready') {
      ready = true;
      notify({ ready: true, hits: [], query: '' });
      if (query) post({ type: 'query', query });
    } else if (msg.type === 'query' && msg.request === request) {
      notify({ ready: true, query, hits: Array.from(msg.hits, (i) => fields[i]) });
    }
  }
  function build() {
    const blocks = data.blocks();
    function pump() {
      if (disposed) return;
      const start = performance.now(),
        rows = [];
      let done = false;
      do {
        const block = blocks.next();
        if (block.done) {
          done = true;
          break;
        }
        for (const f of block.value) {
          fields.push(f);
          rows.push(searchRow(f, data.items));
        }
      } while (rows.length < 1200 && performance.now() - start < 6);
      const original = worker;
      if (rows.length) post({ type: 'append', rows });
      if (disposed || original !== worker) return;
      if (done) post({ type: 'ready' });
      else timer = setTimeout(pump, 0);
    }
    timer = setTimeout(pump, 0);
  }
  function fallback() {
    if (disposed || local) return;
    clearTimeout(timer);
    worker?.terminate();
    worker = null;
    local = engine();
    fields = [];
    ready = false;
    notify({ ready: false, hits: [], query: '' });
    build();
  }
  try {
    worker = create();
    worker.onmessage = ({ data }) => {
      if (!local) receive(data);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      fallback();
    };
    worker.onmessageerror = fallback;
    build();
  } catch {
    fallback();
  }
  return {
    search(value) {
      if (disposed) return;
      query = value;
      request++;
      if (ready && query) post({ type: 'query', query });
    },
    close() {
      disposed = true;
      clearTimeout(timer);
      worker?.terminate();
      fields = [];
      local = null;
    },
  };
}
