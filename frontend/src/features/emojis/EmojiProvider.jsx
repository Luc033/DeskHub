import {request as apiRequest} from '../../lib/api.js';
import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Context, buildCatalog, fallback } from './catalog';
import './emoji.css';
export default function EmojiProvider({ owner, children }) {
  const [data, setData] = useState(fallback),
    [error, setError] = useState('');
  const channel = useRef(),
    pending = useRef(),
    session = useRef();
  const reload = useCallback(async () => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    try {
      const r = await apiRequest('/api/emojis/catalog', {
        signal: request.signal,
        cache: 'no-store',
      });
      if (!r.ok) throw Error();
      const result = await r.json();
      if (
        !result.version ||
        !Array.isArray(result.items) ||
        !Array.isArray(result.visuals)
      )
        throw Error();
      if (!request.signal.aborted) {
        setData((old) => (old.version === result.version ? old : result));
        setError('');
      }
    } catch {
      if (!request.signal.aborted)
        setError('Catálogo indisponível. Exibindo os dados disponíveis.');
    }
  }, []);
  useEffect(() => {
    session.current = new AbortController();
    const bus =
      typeof BroadcastChannel === 'function'
        ? new BroadcastChannel('dh-emojis-' + owner)
        : null;
    channel.current = bus;
    if (bus) bus.onmessage = reload;
    const timer = setTimeout(reload, 0);
    window.addEventListener('focus', reload);
    return () => {
      clearTimeout(timer);
      session.current.abort();
      pending.current?.abort();
      bus?.close();
      window.removeEventListener('focus', reload);
    };
  }, [owner, reload]);
  const catalog = useMemo(() => buildCatalog(data), [data]);
  async function save(item, body, action = '', version = data.version) {
    if (error) throw Error('Reconecte o catálogo antes de salvar.');
    if (!version) throw Error('Aguarde a conexão com o catálogo.');
    const url =
      '/api/emojis' +
      (item ? '/' + encodeURIComponent(item.id) : '') +
      (action && action !== 'archive' ? '/' + action : '');
    const response = await apiRequest(url, {
      method: action === 'archive' ? 'DELETE' : item ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: session.current.signal,
      body: JSON.stringify({ ...body, version }),
    });
    const result = response.status === 204 ? null : await response.json();
    if (response.status === 409) void reload();
    if (
      !response.ok ||
      (action === 'archive' ? response.status !== 204 : !result?.id)
    )
      throw Error(result?.error || 'Não foi possível salvar.');
    channel.current?.postMessage('invalidate');
    await reload();
  }
  return (
    <Context.Provider
      value={{
        ...catalog,
        error,
        loading: !data.version && !error,
        reload,
        save,
      }}
    >
      {children}
    </Context.Provider>
  );
}
