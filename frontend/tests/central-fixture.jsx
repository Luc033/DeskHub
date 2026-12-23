import {createRoot} from 'react-dom/client'
import RunStatus from '../src/automation/RunStatus'
import '../src/index.css'
import '../src/automation/style.css'
window.invoked=0
const action=()=>{window.invoked++}
const states=['','running','io','fill','waiting','confirm','completed','pending','timeout','failed','limit','blocked','cancelled','paused','contract','frequency','duplicate','stale','queued','linked']
const labels=['Sem automação','Executando','Consultando','Preenchimento','Aguardando','Confirmação','Concluída','Pendente','Expirada','Falha','Limitada','Suspensa','Cancelada','Motor suspenso','Atualização','Frequência','Repetida','Edição preservada','Na fila','Vínculo ativo']
function example(state){
 const progress=state && state!=='linked'?{state:state==='fill'?'completed':state==='pending'?'completed':state,node:'consulta',flow:'a',detail:'stack trace',elapsedMs:148}:null
 const dynamic=state?{field:'descricao',entry:'consulta',source:state==='fill'?null:'528',flow:'a',values:[{id:'title'}]}:null
 return {meta:{dynamic},progress,lib:{version:1,vars:[{id:'title',name:'titulo'}],flows:[{live:{id:'a',name:'Resolução da rejeição',nodes:[{id:'consulta',kind:'lookup',entity:'Mensagem',results:[{property:'title'},{property:'value'}]}],type:'both',trigger:'shortcut'}}]},status:'ready',execute:action,cancel:action,detach:action,stale:['timeout','pending','fill'].includes(state)}
}
const root=createRoot(document.getElementById('root'))
window.previewState=(state='')=>root.render(<main className="min-h-screen p-5 bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-white">
<h1 className="text-xl font-bold mb-4">DeskHub · Central de automações</h1>
<div className="grid gap-3" style={{gridTemplateColumns:'repeat(auto-fit,minmax(min(240px,100%),1fr))'}}>
{states.map((s,i)=><div className="rounded-xl bg-slate-50 dark:bg-slate-800 grid justify-items-center p-4 gap-3" key={i}>
<strong className="text-sm">{labels[i]}</strong>
<div className="dh-run-controls"><RunStatus type="phone" auto={example(i===0?state:s)} change={()=>{}} manage={action}/></div>
</div>)}
</div></main>)
window.previewState()

import { createRef } from 'react'
import { Context, fallback } from '../src/features/emojis/catalog'
import AttendanceEditor from '../src/features/attendances/editor/AttendanceEditor'
window.previewEditor=()=>{
 const token='{{resolucao_rejeicao}}'
 const value=Array.from({length:45},(_,i)=>'Orientação de teste '+(i+1)).join('\n')
 root.render(<Context.Provider value={fallback}><div style={{height:480,padding:40}}>
 <AttendanceEditor editorRef={createRef()} label="Tratativa Final" id="tratativa-textarea" initialValue={token} preview={false} onChange={()=>{}} spans={[{from:0,to:token.length,token,id:'resolucao'}]} values={{resolucao:value}}/>
 </div></Context.Provider>)
}
