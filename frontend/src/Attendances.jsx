import {useCallback} from 'react'
import {useWorkspace} from './features/attendances/useWorkspace'
import {TabBar,Dock} from './features/attendances/Workspace'
import { useRemoteList } from './shared/useRemoteList';
import { usePendingAction } from './shared/usePendingAction';
import { LoadingIndicator, Skeleton } from './shared/components/LoadingIndicator';
import Template from './automation/Template'
import {request as apiRequest} from './lib/api.js';
import {CardAction} from './features/attendances/Selection';
import {useCatalog} from './features/emojis/catalog'
import Picker from './automation/Picker'
import {matches as matchesEmoji} from './features/emojis/catalog'
import SaveStatus from './SaveStatus'
import EmojiForm from './features/emojis/EmojiForm'

import RunStatus from './automation/RunStatus';
import CompanyIdentity from './features/attendances/company/CompanyIdentity';
import AttendanceHistory from './features/attendances/search/AttendanceHistory';
import { tips } from './features/attendances/description/commands';
import DeleteAttendance from './features/attendances/DeleteAttendance';
import DescriptionShortcutPicker from './features/attendances/description/DescriptionShortcutPicker';
import AttendanceEditor from './features/attendances/editor/AttendanceEditor';
import EditorToolbar from './features/attendances/editor/EditorToolbar';
import {insert,spans} from './automation/bindings'
import {resolve,binding} from './automation/engine'
import {snapshot as freeze,readMeta,withMeta,contextFor} from './automation/run'
import useAutomation from './automation/useAutomation'
import {EditorMenus} from './automation/Menus'
import './automation/style.css'
import {descriptionText,writeText} from './lib/attendanceClipboard';
import {normalizeCNPJ,isValidCNPJ,maskCNPJ} from './lib/cnpj';
import CnpjInput from './CnpjInput';
import { operationalDate } from "./lib/kpi";
import { useDailyKpi } from "./lib/useDailyKpi";
import { attendanceSession } from "./lib/attendanceSession";
import { useEffectEvent, useLayoutEffect, useState, useEffect, useRef, useContext } from "react";
import {
  Phone,
  Ticket,
  PlusCircle,
  CheckCircle2,
  Clock,
  CheckCircle,
  X,
  Lock,
  PhoneCall,
  AlertTriangle,
  MessageSquare,
  Smile,
  Route,
  Link as LinkIcon,
  Copy,

  Zap,
  Search,
  CheckSquare,
} from "lucide-react";
import { useAutocomplete } from "./useAutocomplete";
import AutocompletePopover from "./AutocompletePopover";
import { apiCall } from "./lib/api";
import { drafts,recordId, newDraftId } from "./lib/attendanceDraftStorage";
import { AuthContext } from "./contexts/auth";

// ================= FUNÇÕES UTILITÁRIAS =================
const formatDateTime = (dateString) => {
  if (!dateString) return "";
  const d = new Date(dateString);
  return d.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const CATEGORY_STYLES = {
  Fiscal: {
    bg: "bg-[#dcfce7] dark:bg-[#166534]/30",
    text: "text-[#166534] dark:text-[#bbf7d0]",
    border: "border-[#bbf7d0] dark:border-[#166534]/60",
  },
  Integrações: {
    bg: "bg-[#dbeafe] dark:bg-[#1e40af]/30",
    text: "text-[#1e40af] dark:text-[#bfdbfe]",
    border: "border-[#bfdbfe] dark:border-[#1e40af]/60",
  },
  ERP: {
    bg: "bg-[#fef9c3] dark:bg-[#854d0e]/30",
    text: "text-[#854d0e] dark:text-[#fef08a]",
    border: "border-[#fef08a] dark:border-[#854d0e]/60",
  },
  Logística: {
    bg: "bg-[#fee2e2] dark:bg-[#991b1b]/30",
    text: "text-[#991b1b] dark:text-[#fecaca]",
    border: "border-[#fecaca] dark:border-[#991b1b]/60",
  },
  "Minha conta": {
    bg: "bg-[#f3e8ff] dark:bg-[#6A2C70]/30",
    text: "text-[#6b21a8] dark:text-[#e9d5ff]",
    border: "border-[#e9d5ff] dark:border-[#6A2C70]/60",
  },
  Financeiro: {
    bg: "bg-[#ffedd5] dark:bg-[#9a3412]/30",
    text: "text-[#9a3412] dark:text-[#fed7aa]",
    border: "border-[#fed7aa] dark:border-[#9a3412]/60",
  },
  API: {
    bg: "bg-[#f1f5f9] dark:bg-[#175676]/40",
    text: "text-[#0f172a] dark:text-[#cbd5e1]",
    border: "border-[#cbd5e1] dark:border-[#175676]/60",
  },
  Outros: {
    bg: "bg-white dark:bg-slate-800",
    text: "text-slate-600 dark:text-slate-200",
    border: "border-slate-200 dark:border-slate-600",
  },
};

export default function Attendances({visible,recovery,onConsumed,onDefer,onManage}) {
  const {user} = useContext(AuthContext);
  const [attendances, setAttendances] = useState([]);
  const [toast, setToast] = useState(null);
  const [localTab, setLocalTab] = useState("phone");

  const { missedCalls, pauses, setMissedCalls, setPauses, limit, disabled, error: kpiError } = useDailyKpi();

  const [dynamicCategories, setDynamicCategories] = useState([]);

  const {active:emojis,loading:emojiLoading,error:emojiError}=useCatalog()
  const messages = useRemoteList('/api/messages');
  const shortcuts = useRemoteList('/api/shortcuts');
  const links = useRemoteList('/api/links');
  const hubLists = {messages, shortcuts, links};
  const hubData = {messages: messages.items, shortcuts: shortcuts.items, links: links.items};
  const hubStates = {
    msg: messages.state, route: shortcuts.state, link: links.state,
    emoji: emojiLoading ? 'loading' : emojiError ? 'failed' : 'ready',
  };
  const [selectedDate, setSelectedDate] = useState(operationalDate);
  const toastTimer=useRef();
  const showToast = useCallback((msg,tone="success") => {
    clearTimeout(toastTimer.current);
    setToast({msg,tone});
    toastTimer.current=setTimeout(() => setToast(null), 3000);
  },[]);
  // Listener para mensagens da extensão
  useEffect(() => {
    const handleExtensionMessage = (event) => {
      // Aceita apenas mensagens da mesma janela (não de iframes)
      if (event.source !== window) return;
      // Guard: event.data pode ser nulo em algumas extensões de terceiros
      if (!event.data || typeof event.data !== "object") return;

      const { type, data } = event.data;

      if (type === "EXTENSION_RESPONSE") {
        if (data?.success) {
          showToast("Dados recebidos da extensão!");

        } else {
          showToast(`Erro da extensão: ${data?.message}`,"error");
        }
      }
    };

    window.addEventListener("message", handleExtensionMessage);
    return () => window.removeEventListener("message", handleExtensionMessage);
  }, [showToast]);

  const [loadState,setLoadState]=useState('loading');
  const listRequest = useRef(0);
  useEffect(() => {
    if (!visible) return;
    const ctl=new AbortController();
    const refresh = () => reloadAttendances(selectedDate,ctl.signal);
    const sync = e => { if (e.key === 'dh:deleted') refresh(); };
    refresh();
    window.addEventListener('storage',sync);
    return ()=>{ ctl.abort(); window.removeEventListener('storage',sync); };
  },[selectedDate,visible]);
  useEffect(() => {
    apiRequest('/api/categories')
      .then(res => res.ok ? res.json() : [])
      .then(data => { if (Array.isArray(data)) setDynamicCategories(data); })
      .catch(() => {});

    // Sincroniza as tratativas padrão do banco com o LocalStorage logo ao abrir a tela
    apiRequest(`/api/settings/system`)
      .then((res) => res.json())
      .then((data) => {
        if (data) {
          if (typeof data.defaultTratativaPhone === 'string') {
            localStorage.setItem("my_default_tratativa_phone:" + user.id, data.defaultTratativaPhone);
          }
          if (typeof data.defaultTratativaTicket === 'string') {
            localStorage.setItem("my_default_tratativa_ticket:" + user.id, data.defaultTratativaTicket);
          }
        }
      })
      .catch((err) => console.error("Erro ao sincronizar tratativas:", err));
  }, [user.id]);

  async function reloadAttendances(day,signal){
    const request = ++listRequest.current;
    try{
      const response=await apiCall('/api/attendances?day='+encodeURIComponent(day),{signal});
      if(!response.ok)throw new Error();
      const rows=await response.json();
      if(!Array.isArray(rows))throw new Error();
      if(request===listRequest.current&&!signal?.aborted){setAttendances(rows);setLoadState('ready')}
    }catch{if(request===listRequest.current&&!signal?.aborted)setLoadState('failed')}
  }
  const [deletion,setDeletion]=useState(null);
  async function confirmDelete(){
    const ids=deletion.rows.map(row=>row.id);
    const pendingDrafts=drafts(user.id);
    // Presence is not a write lock. Only unsaved data or a live write prevents deletion.
    if (ids.some(id => w.controls.current.get(id)?.writing()))
      throw new Error('Aguarde a conclusão do salvamento antes de excluir.');
    if (pendingDrafts.some(d=>ids.includes(recordId(d))))
      throw new Error('Recupere ou descarte o rascunho deste atendimento antes de excluir.');
    async function reconcileOpenTabs(){
      const removed=[];
      for(const {id} of w.tabs){
        if(!ids.includes(id)) continue;
        const result=await apiCall('/api/attendances/'+encodeURIComponent(id)).catch(()=>null);
        if(result?.status===404) removed.push(id);
      }
      if(removed.length) w.remove(removed);
    }
    let res;
    try {
      res=await apiCall('/api/attendances/'+(deletion.bulk?'batch':encodeURIComponent(ids[0])),{
      method:'DELETE',
      ...(deletion.bulk?{headers:{'Content-Type':'application/json'},body:JSON.stringify({ids,revisions:deletion.rows.map(row=>row.revision)})}:{headers:{'If-Match':deletion.rows[0].revision}})
    });
    } catch {
      await reconcileOpenTabs();
      setAttendances([]);
      await reloadAttendances(selectedDate);
      setDeletion(null);
      return showToast('Resposta perdida. Verifique a lista atualizada antes de repetir.', 'warning');
    }
    if([404,409].includes(res.status)||res.status>=500){
      await reconcileOpenTabs();
      setAttendances([]);
      await reloadAttendances(selectedDate);
      setDeletion(null);
      return showToast('Confira os registros atualizados antes de repetir a exclusão.', 'warning');
    }
    if(!res.ok)throw new Error('Não foi possível excluir. Confira os registros e tente novamente.');
    if (w.tabs.some(t=>ids.includes(t.id))) w.remove(ids);
    setAttendances([]);
    setLoadState('loading');
    await reloadAttendances(selectedDate);
    setDeletion(null);
    localStorage.setItem('dh:deleted',String(Date.now()));
    showToast(deletion.bulk?ids.length+(ids.length===1?' atendimento excluído.':' atendimentos excluídos.'):'Atendimento excluído.');
  }

  const currentLocalDateString = operationalDate();

  const todaysAttendancesCount = attendances.filter((a) => {
    if (a.type !== "phone") return false;
    const dateVal = a.openedAt || a.createdAt || a.created_at || a.updatedAt;
    return operationalDate(dateVal ?? "") === currentLocalDateString;
  }).length;

  const todaysTicketsCount = attendances.filter((a) => {
    if (a.type !== "ticket") return false;
    const dateVal = a.openedAt || a.createdAt || a.created_at || a.updatedAt;
    return operationalDate(dateVal ?? "") === currentLocalDateString;
  }).length;

  const filteredAttendances = attendances.filter((a) => {
    if (a.type !== localTab) return false;

    const dateVal = a.openedAt || a.createdAt || a.created_at || a.updatedAt;
    if (!dateVal) return false;

    return operationalDate(dateVal) === selectedDate;
  });




 const w=useWorkspace(user.id,onDefer,showToast)
 const start=row=>w.open(row,localTab)
 const handleOpenNew=()=>start(null)
 const restoring=useRef(!w.ready)
 const announceWorkspace=useEffectEvent(()=>onDefer())
 useEffect(()=>{if(w.ready&&restoring.current){restoring.current=false;announceWorkspace()}},[w.ready])
 const restore=useEffectEvent(draft=>{w.open(null,null,draft);onConsumed()})
 useEffect(()=>{if(recovery&&w.ready)restore(recovery)},[recovery,w.ready])
 const shared={onManage,user,attendances,setAttendances,reloadAttendances,selectedDate,showToast,emojis,hubLists,hubData,hubStates,dynamicCategories}
 return <>
       {toast && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 w-max max-w-[92vw] pointer-events-none break-words bg-slate-800 text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 z-[100] dark:bg-slate-800 dark:border dark:border-slate-700">
          {toast.tone==="success"?<CheckCircle2 className="h-5 w-5 text-teal-400"/>:<AlertTriangle className={toast.tone==="error"?"text-red-400":"text-amber-300"}/>}
          <span role="status" className="font-medium text-sm">{toast.msg}</span>
        </div>
      )}

 {visible&&<>    <div className="animate-in fade-in duration-500 w-full min-w-0 max-w-[1650px] mx-auto pb-12 mt-4">
      {deletion && <DeleteAttendance selection={deletion} onDismiss={()=>setDeletion(null)} onConfirm={confirmDelete}/>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {loadState === 'loading' ? <>
          <Skeleton variant="stat" /><Skeleton variant="stat" />
        </> : <>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col dark:bg-slate-800 dark:border-slate-700">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 dark:text-slate-400">
            Ligações Atendidas
          </span>
          <div className="flex items-center gap-2 mt-auto">
            <PhoneCall
              size={20}
              className="text-[#175676] dark:text-[#1FA697]"
            />
            <span className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              {loadState === 'failed' ? '—' : todaysAttendancesCount}
            </span>
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col dark:bg-slate-800 dark:border-slate-700">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 dark:text-slate-400">
            Tickets Respondidos
          </span>
          <div className="flex items-center gap-2 mt-auto">
            <Ticket size={20} className="text-[#175676] dark:text-[#1FA697]" />
            <span className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              {loadState === 'failed' ? '—' : todaysTicketsCount}
            </span>
          </div>
        </div>
        </>}
        {disabled && !kpiError ? <>
          <Skeleton variant="stat" /><Skeleton variant="stat" />
        </> : <>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col dark:bg-slate-800 dark:border-slate-700">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 dark:text-slate-400">
            Ligações Perdidas
          </span>
          {kpiError && <p role="alert" className="text-xs text-red-500">{kpiError}</p>}
          <div className="flex items-center mt-auto bg-white border border-slate-300 rounded-xl overflow-hidden focus-within:border-[#1FA697] focus-within:ring-2 focus-within:ring-[#1FA697]/20 transition-all dark:bg-slate-900/50 dark:border-slate-700 dark:focus-within:border-[#1FA697]">
            <button disabled={disabled}
              onClick={() =>
                setMissedCalls(String(Math.max(0, Number(missedCalls) - 1)))
              }
              className="px-3 py-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors font-bold text-lg leading-none border-r border-slate-200 flex items-center justify-center dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              -
            </button>
            <input disabled={disabled}
              type="number"
              min="0"
              value={missedCalls}
              onChange={(e) => setMissedCalls(e.target.value)}
              className="w-full bg-transparent p-1.5 outline-none text-center font-bold text-slate-800 text-sm dark:text-slate-200"
            />
            <button disabled={disabled}
              onClick={() =>
                setMissedCalls(String(Number(missedCalls) + 1))
              }
              className="px-3 py-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors font-bold text-lg leading-none border-l border-slate-200 flex items-center justify-center dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              +
            </button>
          </div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col dark:bg-slate-800 dark:border-slate-700">
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider dark:text-slate-400">
              Pausas
            </span>
            <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 dark:bg-slate-700 dark:text-slate-300">
              {limit != null && `Máx ${Math.floor(limit/60)}h${String(limit%60).padStart(2,"0")}`}
            </span>
          </div>
          <div className="flex items-center mt-auto bg-white border border-slate-300 rounded-xl overflow-hidden focus-within:border-[#F2C94C] focus-within:ring-2 focus-within:ring-[#F2C94C]/20 transition-all dark:bg-slate-900/50 dark:border-slate-700 dark:focus-within:border-[#F2C94C]">
            <input disabled={disabled}
              type="time"
              value={pauses}
              onChange={(e) => setPauses(e.target.value)}
              className="w-full bg-transparent p-1.5 outline-none text-center font-bold text-slate-800 text-sm dark:text-slate-200"
            />
          </div>
        </div>
        </>}
      </div>

      <AttendanceHistory categories={[...Object.keys(CATEGORY_STYLES),...dynamicCategories.map(c=>c.name)]} revision={attendances} onDelete={row=>setDeletion({rows:[row]})} dayRows={filteredAttendances} tab={localTab} setTab={setLocalTab}
        date={selectedDate} setDate={d=>{if(d!==selectedDate){setLoadState('loading');setSelectedDate(d)}}} onNew={handleOpenNew} onOpen={start}
        loadState={loadState} retry={()=>{setLoadState('loading');reloadAttendances(selectedDate)}}
        onBatch={rows=>setDeletion({rows,bulk:true})}>
      {selection=>(
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredAttendances.map((att) => {
          const isInProgress = att.status === "in_progress";

          return (
            <div
              key={att.id}
              data-picked={selection.active?selection.selected(att.id):undefined}
              onClick={() => selection.active?selection.toggle(att.id):start(att)}
              className={`p-5 rounded-2xl border shadow-sm transition-all duration-300 cursor-pointer flex flex-col relative overflow-hidden group ${isInProgress ? "bg-white border-[#6A2C70]/40 hover:border-[#6A2C70] hover:shadow-lg hover:shadow-[#6A2C70]/10 dark:bg-slate-800 dark:border-[#6A2C70]/60 dark:hover:border-[#d8a1de] dark:hover:shadow-none" : "bg-slate-50 border-slate-200 opacity-80 hover:opacity-100 hover:shadow-md dark:bg-slate-900/50 dark:border-slate-800 dark:hover:border-slate-700"}`}
            >
              {isInProgress ? (
                <div className="absolute left-0 top-0 bottom-0 w-[5px] bg-[#6A2C70] group-hover:bg-[#4a1e4e] transition-colors dark:bg-[#d8a1de]"></div>
              ) : (
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-slate-400 dark:bg-slate-600"></div>
              )}

              <div className="flex justify-between items-start mb-2 pl-2">
                <h4 className="font-bold text-slate-800 text-lg flex items-center gap-2 dark:text-slate-200">
                  {att.type === "phone" ? (
                    <PhoneCall
                      size={18}
                      className="text-slate-400 dark:text-slate-500"
                    />
                  ) : (
                    <Ticket
                      size={18}
                      className="text-slate-400 dark:text-slate-500"
                    />
                  )}
                  Nº {att.dailyNumber}
                </h4>
                <CardAction selection={selection} row={att} remove={()=>setDeletion({rows:[att]})}/>
              </div>

              <div className="pl-2 mb-4">
                {isInProgress ? (
                  <span className="bg-[#6A2C70]/10 text-[#6A2C70] px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider dark:bg-[#6A2C70]/30 dark:text-[#d8a1de]">
                    Em Progresso
                  </span>
                ) : (
                  <span className="bg-[#1FA697]/10 text-[#175676] px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider dark:bg-[#1FA697]/20 dark:text-[#1FA697]">
                    Finalizado
                  </span>
                )}
              </div>

              <div className="bg-transparent flex-1 pl-2 mb-4 space-y-1.5 text-sm">
                <p className="text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-slate-500 dark:text-slate-500">
                    Razão social:
                  </span>{" "}
                  {att.companyName || "-"}
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-slate-500 dark:text-slate-500">
                    CNPJ:
                  </span>{" "}
                  {att.cnpj || "-"}
                </p>
                {att.ticket && att.ticket !== '#' && (
                  <p className="break-all"><strong>Ticket</strong> {att.ticket}</p>
                )}
                {att.descricao && (
                  <p className="text-slate-800 font-medium mt-2 dark:text-slate-300">
                    {att.descricao}
                  </p>
                )}
              </div>

              <div className="mt-auto pt-3 border-t border-slate-100 pl-2 text-xs text-slate-400 flex items-center gap-1.5 dark:border-slate-700/50 dark:text-slate-500">
                <Clock size={14} />
                {isInProgress
                  ? `Criado em ${formatDateTime(att.openedAt)}`
                  : `Finalizado em ${formatDateTime(att.closedAt || att.openedAt)}`}
              </div>
            </div>
          );
        })}
      </div>
      )}</AttendanceHistory>
</div></>}
 {!w.ready&&<LoadingIndicator label="Restaurando atendimentos"/>}
 {w.tabs.map(tab=><AttendancePanel key={tab.id} tab={tab} w={w} active={!w.mini&&tab.id===w.active} {...shared}/>)}
 {w.mini&&w.tabs.length>0&&<Dock w={w}/>}
 </>
}
function AttendancePanel({tab,w,active,onManage,user,attendances,setAttendances,reloadAttendances,selectedDate,showToast,emojis,hubLists,hubData,hubStates,dynamicCategories}){
 const pristine=useRef(null)
 const opened=useRef(false)
 const lastFocus=useRef(null)
   // Helper function para obter a tratativa correta baseada no tipo
  const getDefaultTratativa = (type = "phone") => {
    const phoneDefault = localStorage.getItem("my_default_tratativa_phone:" + user.id);
    const ticketDefault = localStorage.getItem("my_default_tratativa_ticket:" + user.id);
    const fallback = "Olá, tudo bem?\n\nConforme conversamos...";

    if (type === "phone") return phoneDefault || fallback;
    if (type === "ticket") return ticketDefault || fallback;
    return fallback;
  };

  const defaultTratativa = getDefaultTratativa("phone");

  const { pending, track } = usePendingAction();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [closing, setClosing] = useState(null);
  const modalBackdrop = useRef(null);
  const [isCurrentlyFinalized,setReadOnly]=useState(false);
  const [editorType,setEditorType]=useState('phone');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    ticket: "#",
    descricao: "",
    cnpj: "",
    companyName: "",
    tratativa: defaultTratativa,
    notes: "",
    category: "Outros",
  });

  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [dropdownSearch, setDropdownSearch] = useState("");
  const tratativaRef = useRef(null);
  const notesRef = useRef(null);
  const [preview,setPreview]=useState({tratativa:true,notes:false});
  const [history,setHistory] = useState({});
  const dropdownTarget = useRef(null);


  function editorEvents() {
    return {onFocus:close,onTyping:handleChange,onKeyDown:handleKeyDown,onBlur:close};
  }
  function updateEditor(field,value,available,spans,silent) {
    setHistory(prev=>({...prev,[field]:available}))
    if(!silent)setForm(prev=>{
     const m=readMeta(prev)
     return withMeta({...prev,[field]:value},{...m,[field]:spans,manual:{...m.manual,[field]:true}})
    })
  }

  const quickRefs=useRef(null)
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddForm, setQuickAddForm] = useState({
    type: "messages",
    topic: "",
    title: "",
    content: "",
    url: "",
    name: "",
    value: "",
  });

  const session = useRef(null);
  const timerRef = useRef(null);
  const manualCategory = useRef(false);
  const descriptionInput = useRef(null);
  const submitting = useRef(false);
  function changeDescription(descricao) {
    if (!manualCategory.current) setAutoCategory(true);
    setForm(prev=>({...prev,descricao}));
  }
  const [autoCategory,setAutoCategory] = useState(false);
  const [context,setContext]=useState({});
  const [lookup,setLookup] = useState(false);
  const [saveError,setSaveError] = useState('');

  const [menuOpen,setMenu]=useState(false)
  const auto=useAutomation({form,setForm,session,submitting,editorType,tratativaRef,notesRef,getDefaultTratativa,notify:showToast,onDescription:()=>{if(!manualCategory.current)setAutoCategory(true)},open:isModalOpen&&active})
  const {popup,listRef,confirmItem,handleChange,handleKeyDown,close} = useAutocomplete({...hubData,emojis,lib:auto.lib})
  function menus(editor,label){
   return !isCurrentlyFinalized&&<EditorMenus states={hubStates} {...{editor,label}} lib={auto.lib} query={dropdownSearch} search={setDropdownSearch} results={getFilteredDropdownData} choose={handleInsertShortcut} notify={showToast}
    change={on=>{setMenu(on);if(!on)setActiveDropdown(null)}}
    open={key=>{if(key==='back'){setActiveDropdown(null);return}if(key==='new'||key==='newEmoji'){if(key==='newEmoji')setQuickAddForm(p=>({...p,type:'emojis'}));setIsQuickAddOpen(true)}else handleDropdownToggle(key,editor.current)}}/>
  }
  function copyDescription() {
    return copyToClipboard(descriptionText(form.descricao, form.ticket));
  }

  async function copyToClipboard(text, success = 'Copiado com sucesso!') {
    if (!text?.trim()) {
      showToast(auto.stale ? 'Recalcule o vínculo antes de copiar.' : 'Sem conteúdo disponível para copiar.', 'warning');
      return false;
    }
    const copied = await writeText(text);
    showToast(copied ? success : 'Não foi possível copiar. Selecione o texto e copie manualmente.',copied?'success':'error');
    return copied;
  }

  // ================= COMUNICAÇÃO COM EXTENSÃO =================
  const handleCallExtension = () => {
    // O content script da extensão (content_deskhub.js) escuta eventos
    // window.postMessage com type === "DESKHUB_REQUEST" na mesma janela.
    // Não é possível acessar chrome.runtime diretamente da página React —
    // esse objeto só existe dentro do próprio content script.
    // A ponte correta é sempre via window.postMessage → content script.
    window.postMessage({ type: "DESKHUB_REQUEST" }, "*");
  };

  function openForm(draft, finalized = false, origin = 'recovery', number) {
    if(!draft.form.automationMeta)draft={...draft,originalForm:draft.originalForm||draft.form,form:withMeta({...draft.form,clientName:draft.form.clientName||''},{...contextFor(user.name,draft.form.openedAt||draft.updatedAt),models:{tratativa:finalized?'':undefined}})}
    setMenu(false)
    setIsQuickAddOpen(false);
    setContext({origin,number:number??draft.number,dailyNumber:draft.dailyNumber,openedAt:draft.openedAt,id:draft.attendanceId,draftId:draft.draftId,attached:draft.attached,complement:draft.complement});
    session.current = finalized ? null : attendanceSession(draft);
    manualCategory.current=draft.form.category !== 'Outros';
    setIsCategoryMenuOpen(false);

    setActiveDropdown(null);
    close();
    setHistory({});
    setPreview({tratativa:true,notes:false});
    setAutoCategory(false);
    setLookup(false);
    recovered.current=origin==='recovery';
    retryNow.current=false;
    setSaveError('');setSaveState('');
    if(origin==='card'||origin==='restore'){pristine.current=draft.form;setSaveState('Salvo')}
 setForm(draft.form);
    setEditorType(draft.attendanceType);
    setReadOnly(finalized);
    auto.initialize(draft.form,draft.attendanceType,origin)
    setIsModalOpen(true);
  }


 const boot=useEffectEvent(()=>{if(opened.current)return;opened.current=true;if(tab.draft)openForm(tab.draft);else start(tab.row)})
 useEffect(()=>{boot()},[])
   useEffect(() => {
    let cancelled = false;
    if (!autoCategory || !isModalOpen || closing || isSubmitting || !form.descricao || form.descricao.length < 5) return;

    const timer = setTimeout(async () => {
      try {
        setAnalyzing(true);
        const res = await apiRequest(`/api/ai/categorize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: form.descricao }),
        });

        const data = await res.json();

        if (cancelled || manualCategory.current) return;
        if (data.error) {
          showToast(`Erro: ${data.error}`,"error");
          return;
        }

        if (CATEGORY_STYLES[data.category]) {
          setForm((prev) => {
            if (prev.category === data.category) return prev;
            return { ...prev, category: data.category };
          });
          showToast(`${data.provider || 'IA'} classificou como: ${data.category}`);
        }
      } catch (e) {
        console.error("Erro ao categorizar atendimento:", e);
      } finally {
        if (!cancelled) setAnalyzing(false);
      }
    }, 1500);

    return () => { cancelled=true; clearTimeout(timer); setAnalyzing(false); };
  }, [form.descricao,autoCategory,isModalOpen,isSubmitting,closing,showToast]);

  const [saveState,setSaveState]=useState('');
  const [retryCount,setRetryCount]=useState(0);
  const retryNow=useRef(false);
  const recovered=useRef(false);
  function reviewDraft(compare = true) {
    const local=session.current?.local();
    if (!local || JSON.stringify(local.form)!==JSON.stringify(form)) {
      setSaveError('Não foi possível confirmar a cópia local. Copie os dados antes de sair.');
      return;
    }
    clearTimeout(timerRef.current);
    session.current=null;
    closeAttendance(compare ? recordId(local) : false);
  }
  const [finishing,setFinishing]=useState(false);
  const reflectAutosave = useEffectEvent(row => {
    if (row.number != null && context.number !== row.number)
      setContext(prev => ({...prev, number: row.number, dailyNumber: row.dailyNumber??prev.dailyNumber, openedAt: row.openedAt}));
    if (!attendances.some(a => a.id === row.id)) return reloadAttendances(selectedDate);
    setAttendances(prev => prev.map(a => a.id === row.id ? { ...a, ...row } : a));
  });

  useLayoutEffect(() => {
    const active = session.current;
    if (!isModalOpen || !active || pristine.current===form) return;
    let current=true;
    const immediate=retryNow.current;
    retryNow.current=false;
    try {
      pristine.current=null;active.record(form);setSaveError('');
      setSaveState(recovered.current ? 'Rascunho recuperado - alterações pendentes' : 'Alterações pendentes');
      recovered.current=false;
    }
    catch (err) { setSaveError(err.message); return; }
    timerRef.current = setTimeout(async () => {
      const sent=active.revision();
      try {
        setSaveState('Salvando…');
        const row = await active.persist();
        if (session.current !== active) return;

        await reflectAutosave(row);
        if (session.current !== active) return;
        if(current&&sent===active.revision()&&!active.local()){setSaveError('');setSaveState('Salvo')}
      } catch (err) {
        if (current&&session.current === active&&sent===active.revision()) setSaveError(err.message);
      }
    },immediate ? 0 : 1500);
    return () => {current=false;clearTimeout(timerRef.current)};
  },[form,isModalOpen,retryCount]);

  function start(att) {
    const type = att?.type ?? tab.type;
    const form = {
      clientName:att?.clientName??'',automationMeta:att?.automationMeta||JSON.stringify({...contextFor(user.name,att?.openedAt),models:att?{}:{tratativa:getDefaultTratativa(type),notes:''}}),
      ticket:att?.ticket ?? '#', descricao:att?.descricao ?? '', cnpj:att?.cnpj ?? '',
      companyName:att?.companyName ?? '', tratativa:att ? att.tratativa ?? '' : getDefaultTratativa(type),
      cnpjSnapshotId:att?.cnpjSnapshotId??null,
      notes:att?.notes ?? '', category:att?.category ?? 'Outros',
    };
    const base = att ? Object.fromEntries(Object.keys(form).map(k=>[k,att[k]])) : null;
    openForm({schemaVersion:2,userId:user.id,draftId:att?newDraftId():tab.id,revision:0,
      serverRevision:att?.revision,dailyNumber:att?.dailyNumber,openedAt:att?.openedAt,attached:att?.cnpjSnapshotAttachedAt,complement:att?.cnpjComplement,
      attendanceId:att?.id ?? null,attendanceType:type,form,base},att?.status==='finalized',tab.restored?'restore':att ? 'card' : 'new',att?.number);
  }

  const minimizing = active && w.phase === 'minimizing';
  const exiting = !!closing || minimizing;

  const manageAfterExit = useRef(false);
  function startExit(minimize, defer = false) {
    const backdrop = modalBackdrop.current;
    if (!backdrop || exiting || (submitting.current && minimize)) return;
    // Capture the current frame even if expansion has not yet completed.
    backdrop.style.setProperty('--exit-transform',getComputedStyle(backdrop.firstElementChild).transform);
    backdrop.style.setProperty('--exit-opacity',getComputedStyle(backdrop).opacity);
    if (minimize) w.setPhase('minimizing');
    else setClosing({ defer });
  }
  function closeAttendance(defer = false) {
    startExit(false, defer);
  }
  const completeTransition = useEffectEvent(() => {
    if (closing) {
      const {defer} = closing;
      setIsModalOpen(false);
      setClosing(null);
      w.remove([tab.id],defer===true ? context.id||context.draftId : defer||null, finishing || isCurrentlyFinalized);
    } else if (minimizing) {
      w.setPhase('minimized');
      if (manageAfterExit.current) {
        manageAfterExit.current = false;
        onManage();
      }
    } else if (active && w.phase === 'opening') {
      w.setPhase('open');
    }
  });
  useLayoutEffect(() => {
    if (!isModalOpen || (!closing && (!active || w.phase === 'open'))) return;
    const panel = modalBackdrop.current.firstElementChild;
    const name = exiting ? 'attendance-collapse' : 'attendance-expand';
    const animation = panel.getAnimations().find(a => a.animationName === name);
    if (!animation) return completeTransition();
    let live = true;
    const done = () => {
      if (!live) return;
      live = false;
      completeTransition();
    };
    animation.finished.then(done, done);
    return () => {live = false;};
  }, [active, closing, exiting, isModalOpen, w.phase]);

  function treatmentForm(id) {
    const editor = tratativaRef.current;
    if (!active || id !== tab.id || !editor || editor.detached)
      throw Error('Confira o atendimento aberto antes de copiar.');
    const {state} = editor;
    return withMeta({...form,tratativa:state.doc.toString()}, {
      ...readMeta(form), tratativa:state.field(spans),
    });
  }

  async function copyAndClose() {
    if (closing || submitting.current || !isCurrentlyFinalized) return;
    submitting.current=true;
    try {
      const current = treatmentForm(context.id);
      const text = resolve(current.tratativa,readMeta(current).tratativa,auto.currentValues());
      if (await copyToClipboard(text, 'Copiado e fechado!')) closeAttendance();
    } catch (err) {
      showToast(err.message,'error');
    } finally {
      submitting.current=false;
    }
  }

  async function finish(finalize) {
    if (closing || submitting.current || isSubmitting || (finalize && isCurrentlyFinalized)) return;
    const active = session.current;
    if (!active || (!finalize && (pristine.current===form || saveState==="Salvo"&&!saveError))) return closeAttendance();
    let frozen, text;
    try {
      frozen=finalize?freeze(treatmentForm(active.identity().id),auto.currentValues()):null;
      text=frozen && readMeta(frozen).snapshot.tratativa;
      if (finalize && !text.trim()) return setSaveError('Preencha a tratativa final.');
    } catch (err) {
      showToast(err.message,'error');
      return;
    }
    auto.cancel();
    submitting.current=true;
    clearTimeout(timerRef.current);
    setLookup(false);
    setFinishing(finalize);
    setIsSubmitting(true);
    try {
      // Inicie a cópia no gesto do usuário, antes da fila de gravação.
      const copying=finalize && writeText(text);
      const [saved,copied] = await Promise.all([active.persist(finalize,frozen), copying]);
      session.current=null;
      if(frozen)setForm(frozen)
      setAttendances(rows=>rows.map(row=>row.id===saved.id ? {...row,...saved} : row));
      void reloadAttendances(selectedDate);
      if (!finalize || copied) {
        if(finalize) showToast('Atendimento finalizado e tratativa copiada!');
        closeAttendance();
      } else {
        setLookup(false);
        setAutoCategory(false);
        setActiveDropdown(null);
        close();
        setContext(prev=>({...prev,id:saved.id}));
        setReadOnly(true);
        setSaveError('Atendimento finalizado. Tente novamente em Copiar e fechar.');
        showToast('Atendimento finalizado, mas não foi possível copiar.','error');
      }
    } catch (err) {
      setSaveError(err.message + ' Confira o rascunho antes de sair.');
      showToast(err.message,'error');
      setFinishing(false);
    }
    finally { submitting.current=false; setIsSubmitting(false); }
  }
  const handleCloseModal = () => finish(false);
  const handleFinalize = () => {
    if (isQuickAddOpen || document.querySelector('dialog[open]')) return;
    if (active && modalBackdrop.current?.querySelector('#attendance-form')?.reportValidity()) finish(true);
  };


 const update=w.update
 useLayoutEffect(()=>{
 if(!isModalOpen)return
 update(tab.id,{name:form.clientName,companyName:form.companyName,description:form.descricao,dailyNumber:context.dailyNumber,openedAt:context.openedAt,state:saveState,error:saveError,locked:isCurrentlyFinalized})
 },[isModalOpen,form.clientName,form.companyName,form.descricao,context.dailyNumber,context.openedAt,saveState,saveError,isCurrentlyFinalized,tab.id,update])
 useLayoutEffect(()=>{
 const controls=w.controls.current
 controls.set(tab.id,{writing:()=>isSubmitting||(!isCurrentlyFinalized&&(saveState==='Salvando…'||!!saveError)),close:()=>saveError&&!isCurrentlyFinalized?reviewDraft(false):handleCloseModal(),safe:()=>!isSubmitting&&!closing&&(isCurrentlyFinalized||pristine.current===form||saveState==='Salvo'&&!saveError||JSON.stringify(session.current?.local()?.form)===JSON.stringify(form))})
 return ()=>{controls.delete(tab.id)}
 })
 useLayoutEffect(()=>{
 if(!active||!isModalOpen)return
 const panel=modalBackdrop.current
 const last=lastFocus.current
 if(last&&last.id){
 const input=panel.querySelector('#'+CSS.escape(last.id))
 input?.focus({preventScroll:true})
 if(last.from!=null)input?.setSelectionRange(last.from,last.to)
 panel.querySelector('form').scrollTop=last.scroll
 }
 return ()=>{const saved=lastFocus.current;if(saved)saved.scroll=panel.querySelector('form')?.scrollTop||0}
 },[active,isModalOpen])
   const handleDropdownToggle = (type,view) => {
    close();

    if (activeDropdown === type) {
      setActiveDropdown(null);
      setDropdownSearch("");
    } else {
      if(!view||view.state.readOnly)return;
      dropdownTarget.current={view,selection:view.state.selection.main,doc:view.state.doc};
      if(type==='emoji'){setActiveDropdown(type);setDropdownSearch('');return}
      setActiveDropdown(type);
      setDropdownSearch("");
      hubLists[type === 'msg' ? 'messages' : type === 'route' ? 'shortcuts' : 'links'].reload();
    }
  };

  function handleInsertShortcut(item,owner) {
    const {view,selection,doc}=dropdownTarget.current
    if(!view||view!==owner||view.state.doc!==doc||view.state.readOnly||!view.state.selection.main.eq(selection))return showToast('Texto ou seleção alterados. Abra o Hub novamente.','warning')
    const content=item.content??item.url??item.value
    const refs=binding(auto.lib,item.id,content)
    insert(view,content,refs,selection)
    if(item.value==null)copyToClipboard(resolve(content,refs,auto.values),'Copiado e inserido!')
    setActiveDropdown(null);
    setDropdownSearch('');
  }

  const handleModalBackgroundClick = (e) => {
    if (exiting || e.target !== e.currentTarget) return;

    e.preventDefault();
    if (tratativaRef.current) tratativaRef.current.focus();
    setActiveDropdown(null);
    setIsCategoryMenuOpen(false);
    handleCloseModal();
  };

  const handleQuickAddSubmit = async (e) => {
    e.preventDefault();
    let endpoint = "";
    let payload = {};
    if (quickAddForm.type === "messages") {
      endpoint = "/messages";
      payload = {
        topic: quickAddForm.topic,
        title: quickAddForm.title,
        content: quickAddForm.content,
      };
    } else if (quickAddForm.type === "routes") {
      endpoint = "/shortcuts";
      payload = { title: quickAddForm.title, content: quickAddForm.content };
    } else if (quickAddForm.type === "links") {
      endpoint = "/links";
      payload = { title: quickAddForm.title, url: quickAddForm.url };
    }

    try {
      payload.command=quickAddForm.command?.trim()||null
      if(payload.content&&quickRefs.current?.text===payload.content)payload.spans=quickRefs.current.spans
      const created=await apiRequest(`/api${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if(!created.ok){const data=await created.json().catch(()=>({}));return showToast(created.status===400&&data.error||'Falha ao adicionar ao Hub.','error')}
      quickRefs.current=null
      const item=await created.json()
      const hubKey=endpoint.slice(1)
      hubLists[hubKey].setItems(prev => [item, ...prev.filter(x=>x.id!==item.id)])
      await auto.execute('load')
      setIsQuickAddOpen(false);
      setQuickAddForm({
        type: quickAddForm.type,
        topic: "",
        title: "",
        content: "",
        url: "",
        name: "",
        value: "",
        command: "",
      });
      showToast("Adicionado ao Hub!");
    } catch { showToast('Falha ao adicionar ao Hub.','error'); }
  };

  const getFilteredDropdownData = (type) => {
    if(type==='emoji')return emojis.filter(i=>matchesEmoji(i,dropdownSearch))
    const data =
      type === "msg"
        ? hubData.messages
        : type === "route"
          ? hubData.shortcuts
          : hubData.links;
    if (!dropdownSearch) return data;
    const term = dropdownSearch.toLowerCase();
    return data.filter(
      (item) =>
        (item.title || item.name || "").toLowerCase().includes(term) ||
        item.command?.toLowerCase().includes(term) ||
        (item.content || item.value || item.url || "")
          .toLowerCase()
          .includes(term),
    );
  };


 return <>
 {active&&<>      <AutocompletePopover states={hubStates}
        popup={popup}
        listRef={listRef}
        confirmItem={confirmItem}
      />
</>}
       {isModalOpen && (
        <div
          hidden={!active}
 onSelectCapture={e=>{const el=e.target;if(el.id&&el.selectionStart!=null)lastFocus.current={id:el.id,from:el.selectionStart,to:el.selectionEnd}}}
 data-workspace-phase={active ? w.phase : undefined} data-attendance-open={active?context.origin:undefined}
 onFocusCapture={e=>{if(e.target.id)lastFocus.current={id:e.target.id,scroll:e.currentTarget.querySelector('form')?.scrollTop||0}}}
 onBlurCapture={e=>{const el=e.target;if(el.id)lastFocus.current={id:el.id,from:el.selectionStart,to:el.selectionEnd}}}
          ref={modalBackdrop}
          data-closing={exiting}
          style={!active?{display:'none'}:undefined}
          onMouseDown={handleModalBackgroundClick}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            inert={isSubmitting || exiting}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-[1340px] h-[95vh] flex flex-col animate-in slide-in-from-bottom-4 overflow-hidden dark:bg-slate-900 dark:border dark:border-slate-700"
            onClick={() => setActiveDropdown(null)}
          >

 {active&&<TabBar w={w} onMinimize={()=>startExit(true)}>
              <SaveStatus state={saveState} error={saveError} finalized={isCurrentlyFinalized}
                busy={isSubmitting} finishing={finishing} onKeep={()=>reviewDraft(false)} onResolve={()=>reviewDraft(true)}
                onRetry={()=>{
                  if (!session.current || closing || submitting.current) return;
                  retryNow.current=true;
                  setSaveError('');
                  setRetryCount(n=>n+1);
                }}/>
 </TabBar>}
             <div className="dh-automation-header px-6 py-4 min-h-[69px] border-b border-slate-200 flex justify-between items-center bg-slate-50 shrink-0 max-md:px-3 max-md:py-2 dark:bg-slate-800 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0 flex-1 pr-2 max-md:flex-wrap">
                {isCurrentlyFinalized ? (
                  <span className="bg-[#1FA697]/10 text-[#1FA697] px-3 py-1.5 rounded-md text-sm font-bold flex items-center gap-2 shrink-0 dark:bg-[#1FA697]/20">
                    <Lock size={16} /> Finalizado
                  </span>
                ) : (
                  <span className="bg-[#6A2C70]/10 text-[#6A2C70] px-3 py-1.5 rounded-md text-sm font-bold flex items-center gap-2 shrink-0 dark:bg-[#6A2C70]/30 dark:text-[#d8a1de]">
                    {editorType === "phone" ? (
                      <PhoneCall size={16} />
                    ) : (
                      <Ticket size={16} />
                    )}{" "}
                    Em progresso
                  </span>
                )}
                <span className="hidden sm:inline text-slate-300 mx-1 shrink-0 dark:text-slate-600">
                  |
                </span>

                <CompanyIdentity key={JSON.stringify([user.id,context.draftId,normalizeCNPJ(form.cnpj),isCurrentlyFinalized,isSubmitting])}
                  form={form} context={context} auto={lookup} blocked={isSubmitting} finalized={isCurrentlyFinalized} notify={showToast}
                  save={(snapshot,association)=>{
                    setLookup(false);
                    if(association){
                      setContext(prev=>({...prev,complement:true,attached:association.attachedAt}));
                      setAttendances(rows=>rows.map(row=>row.id===context.id?{...row,cnpjSnapshotId:snapshot.snapshotId,cnpjSnapshotAttachedAt:association.attachedAt,cnpjComplement:true}:row));
                    }
                    const next={...form,cnpjSnapshotId:snapshot?.snapshotId??null,companyName:association?form.companyName:snapshot?.companyName||form.companyName}
                    setForm(next)
                    if(snapshot&&!association&&!isCurrentlyFinalized)auto.execute('lookup',null,next)
                  }}/>
{active&&<>                <div className="relative ml-2 shrink-0 z-[199]">
                  <button
                    type="button"
                    onMouseDown={(e) => e.stopPropagation()}
                    disabled={isCurrentlyFinalized}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsCategoryMenuOpen((prev) => !prev);
                    }}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-black border shadow-sm cursor-pointer transition-all hover:opacity-80 ${(CATEGORY_STYLES[form.category || "Outros"] || CATEGORY_STYLES["Outros"]).bg} ${(CATEGORY_STYLES[form.category || "Outros"] || CATEGORY_STYLES["Outros"]).text} ${(CATEGORY_STYLES[form.category || "Outros"] || CATEGORY_STYLES["Outros"]).border}`}
                    title={`Categoria: ${form.category || "Outros"}`}
                  >
                    {analyzing ? <LoadingIndicator size="xs" label="Analisando categoria" /> : (form.category || "Outros").charAt(0).toUpperCase()}
                  </button>

                  {!isCurrentlyFinalized && isCategoryMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsCategoryMenuOpen(false);
                        }}
                      />
                      <div
                        className="absolute top-full left-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden flex flex-col dark:bg-slate-800 dark:border-slate-700"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider dark:bg-slate-900/50 dark:border-slate-700 dark:text-slate-400">
                          Categoria do Atendimento
                        </div>
                        <div className="p-1">
                          {Object.keys(CATEGORY_STYLES).map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                manualCategory.current=true; setAutoCategory(false); setForm((prev) => ({ ...prev, category: cat }));
                                setIsCategoryMenuOpen(false);
                              }}
                              className={`w-full text-left px-3 py-2 text-sm font-bold cursor-pointer rounded-lg hover:bg-slate-50 flex items-center gap-3 transition-colors ${CATEGORY_STYLES[cat].text} dark:hover:bg-slate-700/50`}
                            >
                              <div
                                className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] border ${CATEGORY_STYLES[cat].bg} ${CATEGORY_STYLES[cat].border} shrink-0`}
                              >
                                {cat.charAt(0).toUpperCase()}
                              </div>
                              {cat}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
</>}              </div>
{active&&!isCurrentlyFinalized&&<div className="dh-run-controls">
                <RunStatus auto={auto} type={editorType} change={setMenu} manage={() => {
                  if (exiting || submitting.current) return;
                  manageAfterExit.current = true;
                  startExit(true);
                }}/>
              </div>}
            </div>
{active&&<>            <form
              inert={isSubmitting}
              key={isCurrentlyFinalized ? "finalized" : "editing"}
              id="attendance-form"
              onKeyDown={e=>{
                if(e.key!=='Tab'||e.defaultPrevented||popup?.items.length||menuOpen||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('[popover],dialog'))return;
                const root=e.currentTarget;
                const fields=[...root.querySelectorAll('.dh-fields input,#tratativa-textarea,#anotacoes-textarea')];
                const tools=[...root.querySelectorAll('button:enabled,a[href]')].filter(el=>el.tabIndex>=0&&el.getClientRects().length&&!el.closest('[popover],dialog'));
                const order=[...fields,...tools];
                const i=order.indexOf(e.target);
                if(i<0)return;
                const next=order[i+(e.shiftKey?-1:1)]||(!e.shiftKey&&root.nextElementSibling?.querySelector('button:enabled'));
                if(next){e.preventDefault();next.focus()}
              }}
              onSubmit={e=>e.preventDefault()}
              className="flex-1 overflow-y-auto p-6 flex flex-col gap-6"
            >
              <div className="dh-fields">
               <label>Nome do cliente
                <input {...auto.events('clientName')} id="attendance-client" autoFocus={context.origin==='new'&&!lastFocus.current} type="text" placeholder="Nome da pessoa atendida" readOnly={isCurrentlyFinalized} value={form.clientName||''}
                  onChange={e=>{const clientName=e.target.value;if(clientName.length>160)return showToast('Máximo de 160 caracteres.','warning');setForm(prev=>({...prev,clientName}))}}/>
               </label>
               <div><div className="dh-label"><label htmlFor="attendance-description">Descrição</label>
               <button type="button" className="dh-trigger" aria-label="Copiar descrição completa" title="Copiar Descrição Completa" aria-keyshortcuts="Control+Alt+B Control+Alt+D" onMouseDown={e=>e.preventDefault()} onClick={copyDescription}><Copy size={14}/></button>
                  <DescriptionShortcutPicker key={context.draftId} input={descriptionInput} type={editorType}
                    execute={!auto.lib.version||auto.lib.flows.some(f=>f.live?.trigger==='shortcut')?auto.execute:null} form={{...form,tratativa:auto.output('tratativa'),notes:auto.output('notes')}} readOnly={isCurrentlyFinalized} change={changeDescription}
                    blocked={!!(w.menu || menuOpen || exiting || isSubmitting || popup || isCategoryMenuOpen || activeDropdown || isQuickAddOpen)}
                    finish={handleFinalize} copy={copyToClipboard} copyDescription={copyDescription} notify={showToast}/></div>
                    <input
                      id="attendance-description" aria-keyshortcuts={isCurrentlyFinalized ? undefined : "Alt+D F2"}
                      title={isCurrentlyFinalized ? undefined : tips.description}
                      ref={descriptionInput}
                      {...auto.events('descricao')}
                      type="text"
                      readOnly={isCurrentlyFinalized}
                      value={form.descricao}
                      onChange={e=>changeDescription(e.target.value)}
                      placeholder="erro na emissão da NF-e..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-[#175676]/20 focus:border-[#175676] transition-all text-sm pr-12 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697] dark:focus:ring-[#1FA697]/20"
                    />
               </div>
               <div><div className="dh-label"><label htmlFor="attendance-cnpj">CNPJ</label>
               <button type="button" className="dh-trigger" disabled={!form.cnpj} title={tips.cnpj} aria-label="Copiar CNPJ formatado" onMouseDown={e=>e.preventDefault()} onClick={()=>copyToClipboard(maskCNPJ(form.cnpj),'CNPJ copiado com sucesso!')}><Copy size={14}/></button></div>
                  <div className="relative">
                    <CnpjInput id="attendance-cnpj" {...auto.events('cnpj')}
                      readOnly={isCurrentlyFinalized}
                      value={form.cnpj}
                      onChange={value=>{
                        const changed=normalizeCNPJ(value)!==normalizeCNPJ(form.cnpj);
                        if(changed)setLookup(true);
                        setForm(prev=>({...prev,cnpj:value,...(changed?{companyName:'',cnpjSnapshotId:null}:{})}));
                      }}
                      placeholder="00.000.000/0001-00"
                      className={`w-full px-4 py-2.5 border rounded-xl outline-none focus:ring-2 transition-all text-sm font-mono pr-[4.5rem] ${
                        !form.cnpj
                          ? "border-slate-200 bg-slate-50 focus:ring-[#175676]/20 focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697] dark:focus:ring-[#1FA697]/20"
                          : !isValidCNPJ(form.cnpj)
                            ? "border-red-400 focus:ring-red-500/20 bg-red-50 text-red-900 dark:bg-red-950/30 dark:border-red-900/50 dark:text-red-400"
                            : "border-[#1FA697] focus:ring-[#1FA697]/20 bg-[#1FA697]/10 text-[#175676] dark:bg-[#1FA697]/20 dark:border-[#1FA697]/50 dark:text-[#1FA697]"
                      }`}
                    />
                    {form.cnpj && isValidCNPJ(form.cnpj) && (
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#1FA697] dark:text-[#1FA697]">
                        <CheckCircle2 size={18} />
                      </div>
                    )}
                    {form.cnpj && !isValidCNPJ(form.cnpj) && (
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-red-500 dark:text-red-400">
                        <AlertTriangle size={18} />
                      </div>
                    )}
                  </div>
               </div>
               <label>Ticket
                  <input {...auto.events('ticket')}
                    type="text"
                    readOnly={isCurrentlyFinalized}
                    value={form.ticket}
                    title={tips.ticket}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        ticket: val.startsWith("#") ? val : "#" + val,
                      }));
                    }}
                    placeholder="#5412345"
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-[#175676]/20 focus:border-[#175676] transition-all text-sm font-mono dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697] dark:focus:ring-[#1FA697]/20"
                  />
               </label>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-[730px] lg:min-h-[350px] grid-rows-2 lg:grid-rows-1">
                <div className="flex flex-col h-full border border-slate-200 rounded-2xl overflow-hidden shadow-sm dark:border-slate-700">
                  <div className="bg-emerald-50/70 px-4 py-3 border-b border-emerald-200 flex flex-wrap gap-1 justify-between items-center shrink-0 dark:bg-emerald-950/50 dark:border-slate-700">
                    <label className="text-sm font-bold text-slate-800 flex items-center gap-2 dark:text-slate-200">
                      <MessageSquare
                        size={18}
                        className="text-[#175676] dark:text-[#1FA697]"
                      />{" "}
                      Tratativa Final
                    </label>
                    <button type="button" className="dh-copy " title="Copiar Tratativa Final" aria-label="Copiar Tratativa Final" onMouseDown={e=>e.preventDefault()} onClick={()=>copyToClipboard(auto.output('tratativa'))}><Copy size={15}/></button>
                    <div className="dh-editor-tools flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        disabled={isCurrentlyFinalized}
                        onClick={handleCallExtension}
                        className="text-xs font-bold"
                        title="Conectar com Extensão"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="20"
                          height="20"
                          viewBox="0 0 16 16"
                          fill="none"
                          className="text-current"
                        >
                          <g clipPath="url(#clip0_deskhub_extension)">
                            <path
                              d="M8 3.5C5.23833 3.5 3 5.72 3 8.45917V10.8333H3.92167V10.5967C3.92167 9.48583 4.82917 8.585 5.94917 8.585C7.06917 8.585 7.97667 9.48583 7.97667 10.5967V10.8333H8.89833V10.5967C8.89833 8.98083 7.5775 7.67167 5.94917 7.67167C5.315 7.67167 4.7275 7.87 4.24667 8.20833C4.75 7.21583 5.78667 6.535 6.98333 6.535C8.67417 6.535 10.045 7.895 10.045 9.57167V10.8333H10.9667V9.57167C10.9667 7.39 9.18333 5.62083 6.98333 5.62083C5.99417 5.62083 5.08917 5.97833 4.3925 6.57083C5.07667 5.28833 6.435 4.41417 8 4.41417C10.2525 4.41417 12.0783 6.225 12.0783 8.45917V10.8333H13V8.45917C13 5.72 10.7617 3.5 8 3.5Z"
                              fill="currentColor"
                            />
                          </g>
                          <defs>
                            <clipPath id="clip0_deskhub_extension">
                              <rect
                                width="10"
                                height="7.33333"
                                fill="white"
                                transform="translate(3 3.5)"
                              />
                            </clipPath>
                          </defs>
                        </svg>
                      </button>
                      {menus(tratativaRef,'Tratativa Final')}
                      <EditorToolbar readOnly={isCurrentlyFinalized} label="tratativa" editorRef={tratativaRef} preview={preview.tratativa} togglePreview={()=>setPreview(prev=>({...prev,tratativa:!prev.tratativa}))} available={history.tratativa}
                        reset={()=>getDefaultTratativa(editorType)} resetRefs={value=>binding(auto.lib,'tratativa-'+editorType,value)} />
                    </div>
                  </div>
                  <AttendanceEditor readOnly={isCurrentlyFinalized} id="tratativa-textarea" label="Tratativa Final" editorRef={tratativaRef}
                    preview={preview.tratativa} initialValue={form.tratativa} hint="Descreva o atendimento..."
                    notify={showToast} values={auto.values} currentValues={auto.currentValues} spans={auto.meta.tratativa} onChange={(...args)=>updateEditor('tratativa',...args)}
                    {...editorEvents()} />
                </div>

                <div className="flex flex-col h-full bg-amber-50/50 border border-amber-200 rounded-2xl overflow-hidden shadow-sm dark:bg-[#F2C94C]/10 dark:border-[#C9A02A]/40">
                  <div className="bg-amber-100/60 px-4 py-3 border-b border-amber-200 flex flex-wrap gap-1 justify-between items-center shrink-0 dark:bg-[#C9A02A]/20 dark:border-[#C9A02A]/30">
                    <label className="text-sm font-bold text-amber-800 flex items-center gap-2 dark:text-[#F2C94C]">
                      <Zap
                        size={18}
                        className="text-amber-600 dark:text-[#F2C94C]"
                      />{" "}
                      Anotações Internas
                    </label>
                    <button type="button" className="dh-copy dh-gold" title="Copiar Anotações Internas" aria-label="Copiar Anotações Internas" onMouseDown={e=>e.preventDefault()} onClick={()=>copyToClipboard(auto.output('notes'))}><Copy size={15}/></button>
                    <div className="dh-amber dh-editor-tools flex items-center flex-wrap">{menus(notesRef,'Anotações Internas')}                    <EditorToolbar readOnly={isCurrentlyFinalized} label="anotações" editorRef={notesRef} preview={preview.notes} togglePreview={()=>setPreview(prev=>({...prev,notes:!prev.notes}))} available={history.notes} reset={()=>''} /></div>
                  </div>
                  <AttendanceEditor readOnly={isCurrentlyFinalized} id="anotacoes-textarea" label="Anotações Internas" editorRef={notesRef}
                    {...editorEvents()} preview={preview.notes} initialValue={form.notes} hint="Notas privadas..."
                    notify={showToast} values={auto.values} currentValues={auto.currentValues} spans={auto.meta.notes} onChange={(...args)=>updateEditor('notes',...args)} />
                </div>
              </div>
            </form>

            <div className="px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-3 shrink-0 dark:bg-slate-800/50 dark:border-slate-800">
              {context.number != null && (
                <span data-internal-id className="mr-auto whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">ID interno: {context.number}</span>
              )}
              {isCurrentlyFinalized ? (
                <button
                  type="button"
                  onClick={copyAndClose}
                  className="px-6 py-2.5 rounded-xl font-bold text-white bg-[#1FA697] hover:bg-[#188075] flex items-center gap-2 shadow-sm transition-colors text-sm dark:bg-[#175676] dark:hover:bg-[#114058]"
                >
                  <Copy size={18} /> Copiar e fechar
                </button>
              ) : (
                <button
                  type="button"
                  title={tips.finish}
                  onClick={handleFinalize}
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl font-bold text-white bg-[#007975] hover:bg-[#006957] flex items-center gap-2 shadow-sm transition-colors text-sm dark:bg-[#1FA697] dark:hover:bg-[#188075] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <CheckCircle size={18} /> {isSubmitting && finishing ? "Finalizando..." : "Finalizar"}
                </button>
              )}
            </div>
</>}          </div>
        </div>
      )}

      {/* QUICK ADD MODAL */}

      {isModalOpen && !isCurrentlyFinalized && isQuickAddOpen && quickAddForm.type==="emojis" &&
        <EmojiForm onClose={saved=>{setIsQuickAddOpen(false);setQuickAddForm(prev=>({...prev,type:"messages"}));if(saved)showToast("Emoji cadastrado.")}}/>}
      {isQuickAddOpen && quickAddForm.type!=="emojis" && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[94dvh] overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 dark:bg-slate-900 dark:border dark:border-slate-700">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 dark:text-slate-200">
                <PlusCircle className="text-[#175676] dark:text-[#1FA697]" />{" "}
                Adicionar ao Hub Rápido
              </h2>
              <button
                onClick={() => setIsQuickAddOpen(false)}
                className="text-slate-400 hover:bg-slate-200 p-1.5 rounded-full dark:hover:bg-slate-800"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={e => track('handleQuickAddSubmit', handleQuickAddSubmit)(e)} className="dh-quick p-6 space-y-3 overflow-y-auto">
              <Picker label="Tipo" value={quickAddForm.type} items={Object.entries({messages:'Mensagem',routes:'Rota',links:'Link',emojis:'Emoji'}).map(([id,title])=>({id,title}))} on={type=>setQuickAddForm(p=>({...p,type}))}/>
              {quickAddForm.type==='messages'&&<Picker required label="Categoria" value={quickAddForm.topic} items={dynamicCategories.map(c=>({id:c.name,title:c.name}))} on={topic=>setQuickAddForm(p=>({...p,topic}))}/>}
              <label>Comando opcional - {{messages:'/',routes:'<',links:'&'}[quickAddForm.type]}{quickAddForm.command||'exemplo'}
                <input placeholder="Comando (opcional, ex: bomdia)" value={quickAddForm.command||''} onChange={e=>setQuickAddForm(p=>({...p,command:e.target.value}))}/>
              </label>
              <label>Título<input required placeholder="Título" value={quickAddForm.title} onChange={e=>setQuickAddForm(p=>({...p,title:e.target.value}))}/></label>
              {quickAddForm.type==='links'?<label>URL<input required type="url" placeholder="URL" value={quickAddForm.url} onChange={e=>setQuickAddForm(p=>({...p,url:e.target.value}))}/></label>:<>
              <strong className="text-sm">Conteúdo</strong>
                  <Template id="new" value={quickAddForm.content} on={content=>setQuickAddForm(p=>({...p,content}))} register={(_,data)=>{quickRefs.current=data}}/>
              </>}
              <div className="pt-2 flex justify-end gap-3">
                <button
                  disabled={pending('handleQuickAddSubmit')} aria-busy={pending('handleQuickAddSubmit')} type="submit"
                  className="bg-[#175676] hover:bg-[#12435c] text-white px-6 py-2.5 rounded-xl font-bold dark:bg-[#1FA697] dark:hover:bg-[#188075]"
                >{pending('handleQuickAddSubmit') && <LoadingIndicator tone="inherit" label="Salvando" />}
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
</>
}
