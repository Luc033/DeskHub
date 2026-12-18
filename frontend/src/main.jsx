import React, { useContext } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import Login from './Login.jsx'
import './index.css'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { AuthContext } from './contexts/auth'

const originalFetch = window.fetch;

const PUBLIC_ROUTES = ['/api/login', '/api/register'];

window.fetch = async (resource, config) => {
  const url = new URL(resource instanceof Request ? resource.url : resource, document.baseURI);
  const isOwnApi = url.origin === location.origin && url.pathname.startsWith('/api/');
  const isPublicRoute = PUBLIC_ROUTES.includes(url.pathname);
  const token = isOwnApi && !isPublicRoute && localStorage.getItem('deskhub_token');
  if (token) {
    const headers = new Headers(config?.headers ?? resource?.headers);
    headers.set('Authorization', 'Bearer ' + token);
    config = {...config, headers, redirect:'error'};
  }
  const response = await originalFetch(resource, config);
  if (response.status === 401 && token && token === localStorage.getItem('deskhub_token')) {
    localStorage.removeItem('deskhub_token');
    window.dispatchEvent(new CustomEvent('auth:token-expired'));
  }
  return response;
};

export function RootComponent() {
  const { loading, user } = useContext(AuthContext);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin h-10 w-10 border-4 border-emerald-500 border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return user ? <App /> : <Login />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <RootComponent />
  </AuthProvider>,
)