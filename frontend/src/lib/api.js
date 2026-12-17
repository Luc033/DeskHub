// A injeção do token e a expiração da sessão são centralizadas em main.jsx.
export async function apiCall(resource, config = {}) {
  const response = await fetch(resource, config);
  if (response.status === 401) throw new Error('Sessão expirada');
  return response;
}
