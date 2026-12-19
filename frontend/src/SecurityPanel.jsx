import {useEffect,useState} from 'react';
import {Monitor, ShieldCheck} from 'lucide-react';
import {apiCall,setSession} from './lib/api';
import {readDraft} from './lib/attendanceDraftStorage';
import {version} from '../package.json';

const date = value => new Date(value).toLocaleString('pt-BR');
const button='rounded-lg px-3 py-2 border border-slate-300 hover:bg-teal-50 dark:border-slate-600 dark:hover:bg-slate-800 disabled:opacity-50';
const labels={login:'Login',logout:'Saída',revoke:'Sessões',password:'Senha',reset:'Redefinição',
  'admin-user':'Administração de contas','ai-settings':'Configuração de IA','global-settings':'Configuração global',registration:'Cadastro'};

const states={ok:'Normal',warning:'Atenção',critical:'Crítico',unknown:'Indisponível',unchecked:'Não verificado',
  missing:'Sem cópia',late:'Atrasado',failed:'Falha',invalid:'Verificação falhou'};
function Operations({data}){
  if(!data)return <p>Relatório do servidor indisponível. Verifique o monitor local.</p>;
  return <section className="space-y-2">
    <p className="text-xs">Verificação de {date(data.checked)}</p>
    {data.stale&&<p role="alert" className="font-semibold text-amber-700 dark:text-amber-300">Relatório desatualizado há mais de 26 horas.</p>}
    <dl className="grid gap-2 sm:grid-cols-2">
      {Object.entries({backup:'Backup cifrado',storage:'Espaço em disco',docker:'Consulta de uso do Docker',tls:'Certificados HTTPS'}).map(([key,title])=>
        <div key={key} className="rounded-lg border border-slate-300 p-3 dark:border-slate-600">
          <dt>{title}</dt><dd className={'font-bold '+(data[key]==='ok'?'text-teal-700 dark:text-teal-300':'text-amber-700 dark:text-amber-300')}>{states[data[key]]}</dd>
        </div>)}
    </dl>
    <p>Última cópia íntegra · {data.latest?date(data.latest):'Sem registro'}</p>
    <p>Último teste de restauração · {data.restored?date(data.restored):'Sem registro'}</p>
  </section>;
}

export default function SecurityPanel({admin,userId}){
  const [failures,setFailures]=useState(false);
  const [draftDate]=useState(()=>readDraft(userId)?.updatedAt);
  const [oldDraft]=useState(()=>Date.now()-Date.parse(draftDate)>7*86400000);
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
    {oldDraft&&<p role="status">Você tem um rascunho local com mais de sete dias. Revise-o em Atendimentos antes de limpar os dados do navegador.</p>}
    <button className={button} onClick={()=>{setError('');setReport(null);refresh(n=>n+1);}}>Atualizar informações</button>
    <p>Sessões ativas · Navegador e sistema são estimativas.</p>
    {error&&<p role="alert" className="text-red-500">{error}</p>}
    {sessions.map(s=><div className="flex flex-wrap items-center gap-3 border-b dark:border-slate-700 pb-4" key={s.id}>
      <Monitor size={18}/><div className="mr-auto"><strong>{s.client||'Dispositivo não identificado'} {s.current?'· Esta sessão':''}</strong>
      <p className="text-xs mt-1">Início {date(s.createdAt)} · Última atividade aproximada {date(s.lastActiveAt || s.createdAt)} · Expira {date(s.expiresAt)}</p></div>
      <button className={button} disabled={busy} onClick={()=>revoke(s.id,s.current)}>Encerrar</button>
    </div>)}
    <div className="flex gap-2 flex-wrap">
      <button className={button} disabled={busy||sessions.length<2} onClick={()=>revoke('others')}>Encerrar outras sessões</button>
      <button className={button} disabled={busy} onClick={()=>revoke('all',true)}>Encerrar todas</button>
    </div>
    {admin&&report&&<>
      <h3 className="font-bold">Diagnóstico · DeskHub {version}</h3>
      <p>Backend e PostgreSQL disponíveis · NF-e {report.nfe?'disponível':'indisponível'} · HTTPS {location.protocol==='https:'?'ativo':'não verificado'}</p>
      <Operations data={report.operations}/>
      <h3 className="font-bold">Últimos 30 eventos</h3>
      <label className="flex items-center gap-2"><input type="checkbox" checked={failures} onChange={e=>setFailures(e.target.checked)}/>Somente falhas</label>
      {!report.events.some(e=>!failures||!e.success)&&<p>Nenhum evento para exibir.</p>}
      {report.events.filter(e=>!failures||!e.success).map((e,i)=><p key={i} className="text-xs break-words">{date(e.createdAt)} · {labels[e.kind]} · {e.success?'Sucesso':'Falha'} · {e.actor||'Não identificado'}</p>)}
    </>}
  </section>;
}
