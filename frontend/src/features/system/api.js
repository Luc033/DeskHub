import { useEffect, useState } from 'react';
import { request } from '../../lib/api';

export async function json(path, method = 'GET', data, signal) {
  const res = await request('/api/' + path, {
    method,
    signal,
    ...(data && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  });
  if (!res.ok)
    throw new Error(
      res.status === 409
        ? 'Dados desatualizados. Reabra a aba antes de continuar.'
        : res.status === 429
          ? 'Limite atingido. Tente novamente mais tarde.'
          : res.status === 400 && path.startsWith('users')
            ? 'Confira os dados. Nome ou e-mail podem estar em uso.'
            : 'Não foi possível concluir a operação. Tente novamente.',
    );
  return res.status === 204 ? null : res.json();
}

export function useData(path) {
  const [entry, set] = useState({});
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    json(path, 'GET', null, signal)
      .then((data) => {
        if (!signal.aborted) set({ data, path, revision });
      })
      .catch((error) => {
        if (!signal.aborted) set({ error, path, revision });
      });
    return () => controller.abort();
  }, [path, revision]);
  return {
    ...(entry.path === path && revision === entry.revision ? entry : {}),
    reload: () => refresh((i) => i + 1),
    replace: (data) => set({ data, path, revision }),
  };
}

export function useGuard(onGuard, dirty, busy) {
  useEffect(() => {
    onGuard(busy ? 'saving' : dirty ? 'dirty' : '');
    return () => onGuard('');
  }, [onGuard, dirty, busy]);
}
