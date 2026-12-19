const fields = 'logradouro complemento unidade bairro localidade uf estado regiao ibge gia ddd siafi'.split(' ');
const fail = status => ({status,error:({
  400:'CEP inválido.',404:'CEP não encontrado.',429:'Limite de consultas atingido.',
  502:'Resposta inválida do serviço de CEP.',503:'Serviço de CEP indisponível.',504:'Tempo de consulta esgotado.'
})[status]});
function createLookup(request = fetch, env = process.env) {
  function setting(name, fallback, max) {
    const n = Number(env['CEP_'+name]);
    return Number.isSafeInteger(n) && n>0 && n<=max ? n : fallback;
  }
  const cache = new Map(), pending = new Map();
  const capacity = setting('CACHE_SIZE',1000,10000);
  const ttl = setting('CACHE_SECONDS',86400,604800)*1000;
  const recent = [];
  async function load(id) {
    const signal = AbortSignal.timeout(setting('TIMEOUT_MS',5000,15000));
    try {
      const r = await request('https://viacep.com.br/ws/'+id+'/json/',{signal,redirect:'manual'});
      if (!r.ok) {
        await r.body?.cancel();
        return fail(r.status===429 ? 429 : r.status>=500 ? 503 : 502);
      }
      let body='';
      for await (const chunk of r.body) {
        body+=Buffer.from(chunk).toString('latin1');
        if (body.length>16384) return fail(502);
      }
      const d=JSON.parse(Buffer.from(body,'latin1').toString());
      if (d?.erro===true || d?.erro==='true') return fail(404);
      const cep=id.slice(0,5)+'-'+id.slice(5);
      if (![cep,id].includes(d?.cep) || !d.localidade || !/^[A-Z]{2}$/.test(d.uf)) return fail(502);
      const data={cep};
      for (const field of fields) {
        const value=d[field] ?? '';
        if (typeof value!=='string'||value.length>500) return fail(502);
        data[field]=value.trim();
      }
      if(cache.size>=capacity) cache.delete(cache.keys().next().value);
      cache.set(id,{data,until:Date.now()+ttl});
      return {status:200,data};
    } catch(e) {
      return fail(signal.aborted || e.name==='TimeoutError' ? 504 : e instanceof SyntaxError ? 502 : 503);
    }
  }
  return async input => {
    if(typeof input!=='string'||!/^\d{5}-?\d{3}$/.test(input))return fail(400);
    const id=input.replace('-','');
    const hit=cache.get(id);
    cache.delete(id);
    if(hit?.until>Date.now()){cache.set(id,hit);return {status:200,data:hit.data};}
    if(pending.has(id))return pending.get(id);
    while(recent.length && recent[0]<=Date.now()-60000)recent.shift();
    if(pending.size>=setting('CONCURRENT',4,20)||recent.length>=setting('PER_MINUTE',60,300))return fail(429);
    recent.push(Date.now());
    pending.set(id,load(id).finally(()=>pending.delete(id)));
    return pending.get(id);
  };
}
module.exports={createLookup};
