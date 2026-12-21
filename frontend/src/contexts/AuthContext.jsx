import { request, setSession, sessionMarker } from '../lib/api';
import { useState, useEffect } from 'react';
import { AuthContext } from './auth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState(null);

  async function logout() {
    try {
      const r = await request('/api/logout', { method: 'POST', keepalive: true });
      if (!r.ok && r.status !== 401) throw new Error();
      setSession('', true);
      setUser(null);
    } catch {
      setSessionExpiredMessage('Revogação não confirmada. Verifique a conexão e tente novamente.');
      window.alert('Não foi possível confirmar o logout. Tente novamente.');
    }
  }

  useEffect(() => {
    let live = true;
    const expired = (event) => {
      setSession('');
      setUser(null);
      setSessionExpiredMessage(event.detail?.message || 'Sua sessão expirou.');
    };
    let disposed = false;
    const changed = async (event) => {
      if (event.key !== 'deskhub:session-change' && event.key !== null) return;
      const before = sessionMarker();
      if (!before && event.key === null) return;
      try {
        const response = await request('/api/me');
        if (disposed || sessionMarker() !== before) return;
        if (!response.ok || response.headers.get('X-DeskHub-Session') === before) return;
        live = false;
        expired({ detail: { message: 'Sessão alterada em outra aba. Recarregue para continuar.' } });
        setLoading(false);
      } catch {
        /* A consulta sem confirmação não comprova troca de sessão. */
      }
    };
    window.addEventListener('storage', changed);
    window.addEventListener('auth:token-expired', expired);
    request('/api/me')
      .then(async (r) => {
        if (!r.ok) return;
        const data = await r.json();
        if (live) {
          setSession(r.headers.get('X-DeskHub-Session'));
          setUser(data);
        }
      })
      .catch(() => {
        if (live) setSessionExpiredMessage('Não foi possível consultar a sessão.');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      disposed = true;
      live = false;
      window.removeEventListener('storage', changed);
      window.removeEventListener('auth:token-expired', expired);
    };
  }, []);

  const login = async (email, password) => {
    const res = await request('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error('Servidor indisponível. Tente novamente em alguns segundos.');
    }

    if (!res.ok)
      throw new Error(
        res.status === 429
          ? 'Muitas tentativas. Aguarde e tente novamente.'
          : res.status >= 500
            ? 'Serviço indisponível. Tente novamente.'
            : res.status === 403
              ? 'Não foi possível validar esta solicitação. Confira o endereço de acesso.'
              : 'E-mail ou senha inválidos.',
      );

    setSession(res.headers.get('X-DeskHub-Session'), true);
    setSessionExpiredMessage(null);
    setUser(data.user);
  };

  const register = async (name, email, password) => {
    const res = await request('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Erro ao registrar');
    }
  };

  return (
    <AuthContext.Provider
      value={{ isAuthenticated: !!user, user, loading, login, register, logout, sessionExpiredMessage }}
    >
      {children}
    </AuthContext.Provider>
  );
}
