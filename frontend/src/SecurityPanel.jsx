import {useEffect,useState} from 'react';
import {Monitor, ShieldCheck} from 'lucide-react';
import {apiCall,setSession} from './lib/api';
import {version} from '../package.json';

const date = value => new Date(value).toLocaleString('pt-BR');
const button='rounded-lg px-3 py-2 border border-slate-300 hover:bg-teal-50 dark:border-slate-600 dark:hover:bg-slate-800 disabled:opacity-50';
const labels={login:'Login',logout:'Saída',revoke:'Sessões',password:'Senha',reset:'Redefinição',
  'admin-user':'Administração de contas','ai-settings':'Configuração de IA','global-settings':'Configuração global',registration:'Cadastro'};

export default function SecurityPanel({admin}){
  const [sessions,setSessions]=useState([]);
  const [report,setReport]=useState(null);
  const [error,setError]=useState('');
  const [revision,refresh]=useState(0);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    const {signal}=controller;
    async function load(path,apply){
      try{
        const res=await apiCall('/api/security/'+path,{signal});
        if(!res.ok)throw Error();
        const data=await res.json();
        if(!signal.aborted)apply(data);
      }catch{if(!signal.aborted)setError('Não foi possível atualizar todos os dados.');}
    }
    load('sessions',setSessions);
    if(admin)load('diagnostics',setReport);
    return ()=>controller.abort();
  },[admin,revision]);
  async function revoke(target,current=false){
    if(busy)return;
    if(target==='all'&&!confirm('Encerrar todas as sessões, inclusive esta?'))return;
    if(target==='others'&&!confirm('Encerrar as sessões nos outros dispositivos?'))return;
    setBusy(true);setError('');
    try{
      const res=await apiCall('/api/security/sessions/'+target,{method:'DELETE',headers:{'X-Confirm':target}});
      if(!res.ok)throw Error();
      if(current){
        setSession('',true);
        window.dispatchEvent(new CustomEvent('auth:token-expired',{detail:{message:'Sessão encerrada.'}}));
      }else refresh(n=>n+1);
    }catch{setError('Não foi possível confirmar o encerramento.');}
    finally{setBusy(false);}
  }
  return <section className="space-y-5 text-sm text-slate-700 dark:text-slate-200">
    <header className="flex items-center gap-3"><ShieldCheck className="text-teal-600"/>
      <h2 className="text-lg font-bold">Segurança e infraestrutura</h2></header>
    <p>Sessões ativas · Navegador e sistema são estimativas.</p>
    {error&&<p role="alert" className="text-red-500">{error}</p>}
    {sessions.map(s=><div className="flex flex-wrap items-center gap-3 border-b dark:border-slate-700 pb-4" key={s.id}>
      <Monitor size={18}/><div className="mr-auto"><strong>{s.client||'Dispositivo não identificado'} {s.current?'· Esta sessão':''}</strong>
      <p className="text-xs mt-1">Início {date(s.createdAt)} · Expira {date(s.expiresAt)}</p></div>
      <button className={button} disabled={busy} onClick={()=>revoke(s.id,s.current)}>Encerrar</button>
    </div>)}
    <div className="flex gap-2 flex-wrap">
      <button className={button} disabled={busy||sessions.length<2} onClick={()=>revoke('others')}>Encerrar outras sessões</button>
      <button className={button} disabled={busy} onClick={()=>revoke('all',true)}>Encerrar todas</button>
    </div>
    {admin&&report&&<>
      <h3 className="font-bold">Diagnóstico · DeskHub {version}</h3>
      <p>Backend e PostgreSQL disponíveis · NF-e {report.nfe?'disponível':'indisponível'} · HTTPS {location.protocol==='https:'?'ativo':'não verificado'}</p>
      <h3 className="font-bold">Eventos recentes</h3>
      {report.events.map((e,i)=><p key={i} className="text-xs break-words">{date(e.createdAt)} · {labels[e.kind]} · {e.success?'Sucesso':'Falha'} · {e.actor||'Não identificado'}</p>)}
    </>}
  </section>;
}
