let marker = '';
export const sessionMarker = () => marker;
export function setSession(value, notify=false) {
  marker = value || '';
  globalThis.window?.dispatchEvent?.(new Event('deskhub:session'));
  if (notify) {
    try { localStorage.setItem('deskhub:session-change', crypto.randomUUID()); }
    catch { /* Private browsing may restrict storage. */ }
  }
}
function expired() {
  setSession('');
  globalThis.window?.dispatchEvent(new CustomEvent('auth:token-expired'));
}

export async function request(resource, config = {}) {
  const origin = globalThis.location?.origin || 'https://localhost:5173';
  const url = new URL(resource,origin);
  if (url.origin !== origin || !url.pathname.startsWith('/api/')) throw new Error('Destino não permitido');
  const current = marker;
  const headers = new Headers(config.headers);
  headers.set('X-DeskHub-Request','1');
  if(current) headers.set('X-DeskHub-Session',current);
  const method=(config.method || 'GET').toUpperCase();
  // Never abort queued writes just because a component unmounted.
  const signals=[config.signal];
  if(method==='GET') signals.push(AbortSignal.timeout(30000));
  let response;
  try {
    // Firefox sends Origin: null on writes in same-origin mode under no-referrer. Use the validated absolute URL.
    response=await fetch(url.href,{...config,headers,credentials:'same-origin',
      redirect:'error',mode:'cors',signal:AbortSignal.any(signals.filter(Boolean))});
  } catch(error) {
    if(error.name==='AbortError')throw error;
    throw new Error(error.name==='TimeoutError'?'Tempo esgotado.':'Servidor indisponível.',{cause:error});
  }
  if(current!==marker) throw new Error('Sessão alterada.');
  if(current && url.pathname!=='/api/login' && (response.status===401 ||
     (response.status===403 && (await response.clone().json().catch(()=>null))?.code==='SESSION_CHANGED'))) expired();
  return response;
}

export async function apiCall(resource, config) {
  const response = await request(resource, config);
  if (response.status === 401) throw new Error('Sessão expirada');
  return response;
}
