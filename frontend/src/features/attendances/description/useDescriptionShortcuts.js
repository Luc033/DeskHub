import { useState, useEffect } from 'react';
import { apiCall } from '../../../lib/api';

const path = '/api/settings/description-shortcuts';
async function request(method, id, body, signal) {
  let response;
  try {
    response = await apiCall(path + (id ? '/' + encodeURIComponent(id) : ''), {
      method,
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Falha ao acessar os atalhos. Verifique a conexão e a sessão.');
  }
  if (response.status === 204) return;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || (method === 'GET' && !Array.isArray(data)))
    throw new Error(data?.error || 'Atalhos indisponíveis. Tente novamente.');
  return data;
}

export default function useDescriptionShortcuts(enabled = true) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  function reload() {
    setLoading(true);
    setError('');
    setRevision((n) => n + 1);
  }
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    request('GET', null, undefined, signal)
      .then((data) => {
        if (!signal.aborted) setRows(data);
      })
      .catch((e) => {
        if (!signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision, enabled]);
  async function save(row, remove = false) {
    const { id, name, description, active, modifier, digit, type } = row;
    const result = await request(
      remove ? 'DELETE' : id ? 'PUT' : 'POST',
      id,
      remove ? undefined : { name, description, active, modifier, digit, type },
    );
    setRows((prev) => [...prev.filter((r) => r.id !== id), ...(remove ? [] : [result])]);
    return result;
  }
  return { rows, loading, error, reload, save };
}
