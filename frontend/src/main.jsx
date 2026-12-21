import { LoadingIndicator } from './shared/components/LoadingIndicator';
import React, { useContext } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import Login from './Login.jsx'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import './index.css'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { AuthContext } from './contexts/auth'

localStorage.removeItem('deskhub_token');

export function RootComponent() {
  const { loading, user } = useContext(AuthContext);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <LoadingIndicator size="lg" tone="mint" label="Abrindo DeskHub" />
      </div>
    );
  }

  return user ? <App key={user.id} /> : <Login />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <RootComponent />
  </AuthProvider>,
)