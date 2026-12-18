import { useState, useEffect } from 'react';
import {AuthContext} from './auth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(()=>Boolean(localStorage.getItem('deskhub_token')));
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState(null);

  function logout() {
    if (localStorage.getItem('deskhub_token')) {
      fetch('/api/logout',{method:'POST',keepalive:true}).then(r=>{
        if (!r.ok && r.status !== 401) setSessionExpiredMessage('Não foi possível confirmar a revogação.');
      }).catch(()=>setSessionExpiredMessage('Sem conexão. Sessão removida apenas deste navegador.'));
    }
    localStorage.removeItem('deskhub_token');
    setUser(null);
  }

  // Escuta evento de token expirado
  useEffect(() => {
    const handleTokenExpired = (event) => {
      setUser(null);
      setSessionExpiredMessage(event.detail?.message || 'Sua sessão expirou.');
      // Auto-limpa mensagem após 5 segundos
      setTimeout(() => setSessionExpiredMessage(null), 5000);
    };

    const changed = event => {
      if (event.key === 'deskhub_token' || event.key === null) setUser(null);
    };
    window.addEventListener('storage',changed);
    window.addEventListener('auth:token-expired',handleTokenExpired);
    return () => {
      window.removeEventListener('storage',changed);
      window.removeEventListener('auth:token-expired',handleTokenExpired);
    };
  }, []);

  // Assim que o site abre, verifica se já tem um token salvo
  useEffect(() => {
    const recoveredToken = localStorage.getItem('deskhub_token');

    if (recoveredToken) {
      // Valida o token no backend e pega os dados do usuário
      fetch('/api/me', {
        headers: { 'Authorization': `Bearer ${recoveredToken}` }
      })
      .then(res => {
        if (res.ok) return res.json();
        throw new Error('Token inválido');
      })
      .then(data => {
        if (localStorage.getItem('deskhub_token') === recoveredToken) setUser(data);
      })
      .catch(() => {
        if (localStorage.getItem('deskhub_token') === recoveredToken) setUser(null);
      })
      .finally(() => setLoading(false));
    }
  }, []);

  const login = async (email, password) => {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error('Servidor indisponível. Tente novamente em alguns segundos.');
    }
    
    if (!res.ok) throw new Error(data.error || 'Erro ao fazer login');

    localStorage.setItem('deskhub_token', data.token);
    setUser(data.user);
  };

  const register = async (name, email, password) => {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Erro ao registrar');
    }
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated: !!user, user, loading, login, register, logout, sessionExpiredMessage }}>
      {children}
    </AuthContext.Provider>
  );
}