import {request as apiRequest} from './lib/api.js';
import {CardAction} from './features/attendances/Selection';
import {useCatalog} from './features/emojis/catalog'
import EmojiPicker from './features/emojis/EmojiPicker'
import EmojiForm from './features/emojis/EmojiForm'
import {run as formatCommand} from './features/attendances/editor/formatCommands'
import CompanyIdentity from './features/attendances/company/CompanyIdentity';
import AttendanceHistory from './features/attendances/search/AttendanceHistory';
import { tips } from './features/attendances/description/commands';
import DeleteAttendance from './features/attendances/DeleteAttendance';
import DescriptionShortcutPicker from './features/attendances/description/DescriptionShortcutPicker';
import AttendanceEditor from './features/attendances/editor/AttendanceEditor';
import EditorToolbar from './features/attendances/editor/EditorToolbar';
import {replace} from './features/attendances/editor/editorCommands';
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
import { readDraft, newDraftId } from "./lib/attendanceDraftStorage";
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

export default function Attendances({recovery,onConsumed,onDefer}) {
  const {user} = useContext(AuthContext);
  // Helper function para obter a tratativa correta baseada no tipo
  const getDefaultTratativa = (type = "phone") => {
    const phoneDefault = localStorage.getItem("my_default_tratativa_phone:" + user.id);
    const ticketDefault = localStorage.getItem("my_default_tratativa_ticket:" + user.id);
    const fallback = "Olá, tudo bem?\n\nMe chamo Lucas e conforme conversamos...";

    if (type === "phone") return phoneDefault || fallback;
    if (type === "ticket") return ticketDefault || fallback;
    return fallback;
  };

  const defaultTratativa = getDefaultTratativa("phone");

  const [attendances, setAttendances] = useState([]);
  const [toast, setToast] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [closing, setClosing] = useState(null);
  const modalBackdrop = useRef(null);
  const [isCurrentlyFinalized,setReadOnly]=useState(false);
  const [editorType,setEditorType]=useState('phone');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localTab, setLocalTab] = useState("phone");

  const { missedCalls, pauses, setMissedCalls, setPauses, limit, disabled, error: kpiError } = useDailyKpi();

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
  const [dynamicCategories, setDynamicCategories] = useState([]);

  const {active:emojis}=useCatalog()
  const [emojiTarget,setEmojiTarget]=useState(null)
  const [hubData, setHubData] = useState({
    messages: [],

    shortcuts: [],
    links: [],
  });
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [dropdownSearch, setDropdownSearch] = useState("");
  const tratativaRef = useRef(null);
  const notesRef = useRef(null);
  const [preview,setPreview]=useState({tratativa:true,notes:false});
  const [history,setHistory] = useState({});
  const dropdownTarget = useRef(null);
  const activeEditor = useRef(tratativaRef);
  const {popup,listRef,confirmItem,handleChange,handleKeyDown,close} = useAutocomplete({...hubData,emojis});
  function editorEvents(ref) {
    return {onFocus:()=>{activeEditor.current=ref;close();},onTyping:handleChange,onKeyDown:handleKeyDown,onBlur:close};
  }
  function updateEditor(field,value,available) {
    setHistory(prev=>({...prev,[field]:available}));
    setForm(prev=>({...prev,[field]:value}));
  }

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

  const [selectedDate, setSelectedDate] = useState(operationalDate);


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

  const toastTimer=useRef();
  const showToast = (msg,tone="success") => {
    clearTimeout(toastTimer.current);
    setToast({msg,tone});
    toastTimer.current=setTimeout(() => setToast(null), 3000);
  };

  function copyDescription() {
    return copyToClipboard(descriptionText(form.descricao, form.ticket));
  }

  async function copyToClipboard(text, success = 'Copiado com sucesso!') {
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
          showToast(`Erro da extensão: ${data?.message}`);
        }
      }
    };

    window.addEventListener("message", handleExtensionMessage);
    return () => window.removeEventListener("message", handleExtensionMessage);
  }, []);

  const [loadState,setLoadState]=useState('loading');
  useEffect(() => {
    const ctl=new AbortController();
    reloadAttendances(selectedDate,ctl.signal);
    return ()=>ctl.abort();
  },[selectedDate]);
  useEffect(() => {
    Promise.all([
      apiRequest(`/api/messages`).then((res) => res.json()),
      apiRequest(`/api/shortcuts`).then((res) => res.json()),
      apiRequest(`/api/links`).then((res) => res.json()),

    ]).then(([messages, shortcuts, links]) =>
      setHubData({ messages, shortcuts, links }),
    );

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

  function openForm(draft, finalized = false, origin = 'recovery', number) {
    setEmojiTarget(null);setIsQuickAddOpen(false);
    setContext({origin,number,id:draft.attendanceId,draftId:draft.draftId,attached:draft.attached,complement:draft.complement});
    session.current = finalized ? null : attendanceSession(draft);
    manualCategory.current=draft.form.category !== 'Outros';
    setIsCategoryMenuOpen(false);
    activeEditor.current=tratativaRef;
    setActiveDropdown(null);
    close();
    setHistory({});
    setPreview({tratativa:true,notes:false});
    setAutoCategory(false);
    setLookup(false);
    setSaveError('');
    setForm(draft.form);
    setEditorType(draft.attendanceType);
    setReadOnly(finalized);
    setIsModalOpen(true);
  }

  const restore = useEffectEvent(draft=>{
    openForm(draft);
    onConsumed();
  });
  useEffect(()=>{
    if (recovery) restore(recovery);
  },[recovery]);

  useEffect(() => {
    let cancelled = false;
    if (!autoCategory || !isModalOpen || closing || isSubmitting || !form.descricao || form.descricao.length < 5) return;

    const timer = setTimeout(async () => {
      try {
        showToast("Analisando a categoria...");
        const res = await apiRequest(`/api/ai/categorize`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: form.descricao }),
        });

        const data = await res.json();

        if (cancelled || manualCategory.current) return;
        if (data.error) {
          showToast(`Erro: ${data.error}`);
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
      }
    }, 1500);

    return () => { cancelled=true; clearTimeout(timer); };
  }, [form.descricao,autoCategory,isModalOpen,isSubmitting,closing]);

  async function reloadAttendances(day,signal){
    try{
      const response=await apiCall('/api/attendances?day='+encodeURIComponent(day),{signal});
      if(!response.ok)throw new Error();
      const rows=await response.json();
      if(!Array.isArray(rows))throw new Error();
      if(!signal?.aborted){setAttendances(rows);setLoadState('ready')}
    }catch{if(!signal?.aborted)setLoadState('failed')}
  }

  const reflectAutosave = useEffectEvent(row => {
    if (row.number != null && context.number !== row.number)
      setContext(prev => ({...prev, number: row.number}));
    if (!attendances.some(a => a.id === row.id)) return reloadAttendances(selectedDate);
    setAttendances(prev => prev.map(a => a.id === row.id ? { ...a, ...row } : a));
  });

  useLayoutEffect(() => {
    const active = session.current;
    if (!isModalOpen || !active) return;
    try { active.record(form); }
    catch (err) { setSaveError(err.message); return; }
    timerRef.current = setTimeout(async () => {
      try {
        const row = await active.persist();
        if (session.current !== active) return;

        await reflectAutosave(row);
        if (session.current !== active) return;
        setSaveError('');
      } catch (err) {
        if (session.current === active) setSaveError(err.message + ' Rascunho local mantido.');
      }
    },1500);
    return () => clearTimeout(timerRef.current);
  },[form,isModalOpen]);

  function start(att) {
    if (readDraft(user.id)) {
      onDefer();
      return showToast('Recupere ou descarte o rascunho pendente antes de continuar.');
    }
    const type = att?.type ?? localTab;
    const form = {
      ticket:att?.ticket ?? '#', descricao:att?.descricao ?? '', cnpj:att?.cnpj ?? '',
      companyName:att?.companyName ?? '', tratativa:att ? att.tratativa ?? '' : getDefaultTratativa(type),
      cnpjSnapshotId:att?.cnpjSnapshotId??null,
      notes:att?.notes ?? '', category:att?.category ?? 'Outros',
    };
    const base = att ? Object.fromEntries(Object.keys(form).map(k=>[k,att[k]])) : null;
    openForm({schemaVersion:2,userId:user.id,draftId:newDraftId(),revision:0,
      attached:att?.cnpjSnapshotAttachedAt,complement:att?.cnpjComplement,
      attendanceId:att?.id ?? null,attendanceType:type,form,base},att?.status==='finalized',att ? 'card' : 'new',att?.number);
  }

  function closeAttendance(defer = false) {
    const backdrop = modalBackdrop.current;
    if (!backdrop || closing) return;
    // Se o usuário fechar durante a entrada, recolher a partir do tamanho atual.
    const transform = getComputedStyle(backdrop.firstElementChild).transform;
    setClosing({ defer, transform, opacity: getComputedStyle(backdrop).opacity });
  }

  const completeClose = useEffectEvent((defer) => {
    setIsModalOpen(false);
    setClosing(null);
    if (defer) onDefer();
  });

  useLayoutEffect(() => {
    if (!closing) return;
    const panel = modalBackdrop.current.firstElementChild;
    const exit = panel.getAnimations().find(a => a.animationName === 'attendance-collapse');
    // Sem animação (movimento reduzido), desmontar antes do próximo quadro.
    if (!exit) return completeClose(closing.defer);
    let active = true;
    const done = () => { if (active) completeClose(closing.defer); };
    exit.finished.then(done, done);
    return () => { active = false; };
  }, [closing]);

  async function finish(finalize) {
    if (closing || submitting.current || isSubmitting || (finalize && isCurrentlyFinalized)) return;
    if (finalize && !form.tratativa) return setSaveError('Preencha a tratativa final.');
    const active = session.current;
    if (!active) return closeAttendance();
    submitting.current=true;
    clearTimeout(timerRef.current);
    setLookup(false);
    setIsSubmitting(true);
    try {
      const saved = await active.persist(finalize);
      session.current=null;
      const copied = !finalize || await copyToClipboard(form.tratativa,'Atendimento finalizado e tratativa copiada!');
      if (copied) {
        closeAttendance();
      } else {
        setLookup(false);
        setAutoCategory(false);
        setActiveDropdown(null);
        close();
        setContext(prev=>({...prev,id:saved.id}));
        setReadOnly(true);
        setSaveError('Atendimento finalizado. Copie a tratativa manualmente.');
      }
      await reloadAttendances(selectedDate);
    } catch (err) { setSaveError(err.message + ' Confira o rascunho antes de sair.'); }
    finally { submitting.current=false; setIsSubmitting(false); }
  }
  const handleOpenNew = () => { if (!isModalOpen) start(null); };
  const handleCloseModal = () => finish(false);
  const handleFinalize = () => {
    if (isQuickAddOpen || emojiTarget || document.querySelector('dialog[open]')) return;
    if (document.getElementById('attendance-form')?.reportValidity()) finish(true);
  };

  useEffect(()=>{
    if(!isModalOpen||isCurrentlyFinalized||!context.draftId)return;
    const key='dh:editing:'+user.id+':'+(context.id??context.draftId)+':'+newDraftId();
    const renew=()=>localStorage.setItem(key,String(Date.now()+120000));
    renew();
    const timer=setInterval(renew,30000);
    return ()=>{clearInterval(timer);localStorage.removeItem(key)};
  },[isModalOpen,isCurrentlyFinalized,context.id,context.draftId,user.id]);
  const [deletion,setDeletion]=useState(null);
  async function confirmDelete(){
    const ids=deletion.rows.map(row=>row.id);
    const draft=readDraft(user.id);
    if(Object.keys(localStorage).some(k=>ids.some(id=>k.startsWith('dh:editing:'+user.id+':'+id+':'))&&Number(localStorage.getItem(k))>Date.now()))
      throw new Error('Feche a edição ativa antes de excluir.');
    if (draft && ids.includes(draft.attendanceId ?? draft.draftId))
      throw new Error('Recupere ou descarte o rascunho deste atendimento antes de excluir.');
    let res;
    try {
      res=await apiCall('/api/attendances/'+(deletion.bulk?'batch':encodeURIComponent(ids[0])),{
      method:'DELETE',
      ...(deletion.bulk?{headers:{'Content-Type':'application/json'},body:JSON.stringify({ids,revisions:deletion.rows.map(row=>row.revision)})}:{})
    });
    } catch {
      setAttendances([]);
      await reloadAttendances(selectedDate);
      setDeletion(null);
      return showToast('Resposta perdida. Verifique a lista atualizada antes de repetir.', 'warning');
    }
    if([404,409].includes(res.status)||res.status>=500){
      setAttendances([]);
      await reloadAttendances(selectedDate);
      setDeletion(null);
      return showToast('Confira os registros atualizados antes de repetir a exclusão.', 'warning');
    }
    if(!res.ok)throw new Error('Não foi possível excluir. Confira os registros e tente novamente.');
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



  const handleDropdownToggle = async (type) => {
    close();
    if(type==="emoji"){
      setActiveDropdown(null)
      const view=tratativaRef.current
      if(view&&!view.state.readOnly)formatCommand(view,'image',{warn:showToast,open:data=>setEmojiTarget({...data,selection:view.state.selection.main,owner:context.draftId})})
      return
    }
    if (activeDropdown === type) {
      setActiveDropdown(null);
      setDropdownSearch("");
    } else {
      const view=activeEditor.current.current;
      dropdownTarget.current={view,selection:view.state.selection.main};
      setActiveDropdown(type);
      setDropdownSearch("");
      try {
        const endpoint =
          type === "msg"
            ? "messages"
            : type === "route"
              ? "shortcuts"
              : "links";
        const res = await apiRequest(`/api/${endpoint}`);
        const data = await res.json();
        setHubData((prev) => ({ ...prev, [endpoint]: data }));
      } catch { showToast('Falha ao carregar atalhos.'); }
    }
  };

  function handleInsertShortcut(content) {
    const {view,selection}=dropdownTarget.current;
    if(view!==activeEditor.current.current) return;
    replace(view,content,selection.from,selection.to);
    copyToClipboard(content,'Copiado e inserido!');
    setActiveDropdown(null);
    setDropdownSearch('');
  }

  const handleModalBackgroundClick = (e) => {
    if (closing || e.target !== e.currentTarget) return;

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
      await apiRequest(`/api${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // Recarrega a lista recém-alterada para que o popover de atalhos
      // (< / & : ) e os dropdowns da barra reflitam o novo cadastro.
      const hubKey = endpoint.replace("/", "");
      const res = await apiRequest(`/api${endpoint}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setHubData((prev) => ({ ...prev, [hubKey]: data }));
      }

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
    } catch { showToast('Falha ao adicionar ao Hub.'); }
  };

  const getFilteredDropdownData = (type) => {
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

  return (
    <div className="animate-in fade-in duration-500 w-full min-w-0 max-w-[1650px] mx-auto pb-12 mt-4">
      {toast && (
        <div className="fixed bottom-8 right-8 bg-slate-800 text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 z-[100] dark:bg-slate-800 dark:border dark:border-slate-700">
          {toast.tone==="success"?<CheckCircle2 className="h-5 w-5 text-teal-400"/>:<AlertTriangle className={toast.tone==="error"?"text-red-400":"text-amber-300"}/>}
          <span role="status" className="font-medium text-sm">{toast.msg}</span>
        </div>
      )}
      {deletion && <DeleteAttendance selection={deletion} onDismiss={()=>setDeletion(null)} onConfirm={confirmDelete}/>}
      <AutocompletePopover
        popup={popup}
        listRef={listRef}
        confirmItem={confirmItem}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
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
              {todaysAttendancesCount}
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
              {todaysTicketsCount}
            </span>
          </div>
        </div>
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
      {isModalOpen && (
        <div
          data-attendance-open={context.origin}
          ref={modalBackdrop}
          data-closing={!!closing}
          style={closing ? { '--exit-transform': closing.transform, '--exit-opacity': closing.opacity } : undefined}
          onMouseDown={handleModalBackgroundClick}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            inert={isSubmitting || !!closing}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[95vh] flex flex-col animate-in slide-in-from-bottom-4 overflow-hidden dark:bg-slate-900 dark:border dark:border-slate-700"
            onClick={() => setActiveDropdown(null)}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50 shrink-0 dark:bg-slate-800 dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0 flex-1 pr-2 max-sm:flex-wrap">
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
                    setForm(prev=>({...prev,cnpjSnapshotId:snapshot?.snapshotId??null,
                      companyName:association?prev.companyName:snapshot?.companyName||prev.companyName}));
                  }}/>
                <div className="relative ml-2 shrink-0 z-[199]">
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
                    {(form.category || "Outros").charAt(0).toUpperCase()}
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
              </div>
              <button
                onClick={handleCloseModal}
                disabled={isSubmitting}
                className="text-slate-500 hover:text-slate-800 hover:bg-slate-200 px-4 py-2 rounded-xl transition-colors shrink-0 font-semibold text-sm dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-slate-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <X size={16} className="inline mr-1" aria-hidden="true" />
                Fechar
              </button>
            </div>

            <form
              inert={isSubmitting}
              key={isCurrentlyFinalized ? "finalized" : "editing"}
              id="attendance-form"
              onSubmit={e=>e.preventDefault()}
              className="flex-1 overflow-y-auto p-6 flex flex-col gap-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 shrink-0">
                <div className="md:col-span-12 xl:col-span-6 relative">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 mb-1">
                  <label htmlFor="attendance-description" className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Descrição:{" "}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      auxílio referente
                    </span>
                  </label>
                  <DescriptionShortcutPicker key={context.draftId} input={descriptionInput} type={editorType}
                    form={form} readOnly={isCurrentlyFinalized} change={changeDescription}
                    blocked={!!(closing || isSubmitting || popup || isCategoryMenuOpen || activeDropdown || emojiTarget || isQuickAddOpen)}
                    finish={handleFinalize} copy={copyToClipboard} copyDescription={copyDescription} notify={showToast}/>
                  </div>
                  <div className="relative">
                    <input
                      id="attendance-description"
                      title={isCurrentlyFinalized ? undefined : tips.description}
                      ref={descriptionInput}
                      autoFocus={context.origin === 'new'}
                      type="text"
                      readOnly={isCurrentlyFinalized}
                      value={form.descricao}
                      onChange={e=>changeDescription(e.target.value)}
                      placeholder="erro na emissão da NF-e..."
                      className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-[#175676]/20 focus:border-[#175676] transition-all text-sm pr-12 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697] dark:focus:ring-[#1FA697]/20"
                    />
                    <button
                      type="button"
                      onClick={copyDescription}
                      aria-keyshortcuts="Control+Alt+B Control+Alt+D"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:bg-[#175676]/10 hover:text-[#175676] rounded-lg transition-colors dark:hover:bg-slate-700 dark:hover:text-[#1FA697]"
                      title="Copiar Descrição Completa"
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                </div>

                <div className="md:col-span-6 xl:col-span-3">
                  <label className="block text-sm font-semibold text-slate-700 mb-1 dark:text-slate-300">
                    Ticket
                  </label>
                  <input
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
                </div>

                <div className="md:col-span-6 xl:col-span-3">
                  <label className="block text-sm font-semibold text-slate-700 mb-1 dark:text-slate-300">
                    CNPJ
                  </label>
                  <div className="relative">
                    <CnpjInput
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
                    <button type="button" disabled={!form.cnpj} title={tips.cnpj} aria-label="Copiar CNPJ formatado"
                      className="absolute right-9 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 dark:text-slate-300 disabled:opacity-30 enabled:hover:text-teal-700 enabled:hover:bg-teal-100 focus-visible:ring-2 motion-safe:transition-colors"
                      onMouseDown={e=>e.preventDefault()} onClick={()=>copyToClipboard(maskCNPJ(form.cnpj),'CNPJ copiado com sucesso!')}><Copy size={16}/></button>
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
              </div>

              <div
                className="flex flex-wrap items-center gap-2 bg-slate-100 p-2.5 rounded-xl border border-slate-200 shrink-0 relative dark:bg-slate-800 dark:border-slate-700"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  disabled={isCurrentlyFinalized}
                  onClick={() => setIsQuickAddOpen(true)}
                  className="bg-[#175676] hover:bg-[#114058] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-1.5 shadow-sm dark:bg-[#1FA697] dark:hover:bg-[#188075]"
                >
                  <PlusCircle size={16} /> Novo
                </button>
                <div className="h-6 w-px bg-slate-300 mx-2 dark:bg-slate-600"></div>

                {[
                  {
                    id: "msg",
                    label: "Mensagens",
                    icon: MessageSquare,
                    data: hubData.messages,
                  },
                  {
                    id: "emoji",
                    label: "Emojis",
                    icon: Smile,
                    data: emojis,
                  },
                  {
                    id: "route",
                    label: "Rotas",
                    icon: Route,
                    data: hubData.shortcuts,
                  },
                  {
                    id: "link",
                    label: "Links",
                    icon: LinkIcon,
                    data: hubData.links,
                  },
                ].map((menu) => (
                  <div key={menu.id} className="relative">
                    <button
                      type="button"
                      disabled={isCurrentlyFinalized}
                      title={menu.id==='emoji'?'Inserir na Tratativa Final':undefined}
                      onMouseDown={e=>{if(menu.id==='emoji')e.preventDefault()}}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDropdownToggle(menu.id);
                      }}
                      className={`border px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm ${activeDropdown === menu.id ? "bg-white border-[#1FA697] text-[#175676] dark:bg-slate-700 dark:border-[#1FA697] dark:text-slate-100" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"}`}
                    >
                      <menu.icon size={16} className="text-[#1FA697]" />{" "}
                      {menu.label}
                    </button>

                    {activeDropdown === menu.id && (
                      <div
                        className="absolute top-full left-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden flex flex-col max-h-80 dark:bg-slate-800 dark:border-slate-700"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="p-2 border-b border-slate-100 bg-slate-50 shrink-0 dark:bg-slate-900/50 dark:border-slate-700">
                          <div className="relative">
                            <Search
                              size={14}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                            <input
                              type="text"
                              autoFocus
                              placeholder={`Pesquisar em ${menu.label}...`}
                              value={dropdownSearch}
                              onKeyDown={e=>{
                                if(e.key==="Escape") {setActiveDropdown(null); activeEditor.current.current.focus();}
                                if(e.key==="Enter") {
                                  e.preventDefault();
                                  const item=getFilteredDropdownData(menu.id)[0];
                                  if(item) handleInsertShortcut(item.content || item.value || item.url);
                                }
                              }}
                              onChange={(e) =>
                                setDropdownSearch(e.target.value)
                              }
                              className="w-full bg-white border border-slate-200 pl-8 pr-3 py-1.5 rounded-lg text-sm outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 dark:focus:border-[#1FA697]"
                            />
                          </div>
                        </div>
                        <div className="overflow-y-auto flex-1 p-1">
                          {getFilteredDropdownData(menu.id).map((item) => {
                            const content =
                              item.content || item.value || item.url;
                            const title = item.title || item.name;
                            return (
                              <button
                                type="button"
                                key={item.id}
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleInsertShortcut(content);
                                }}
                                className="w-full text-left p-3 border-b last:border-b-0 border-slate-100 hover:bg-slate-50 transition-colors group rounded-lg dark:border-slate-700 dark:hover:bg-slate-700"
                              >
                                <p className="font-bold text-sm text-slate-800 truncate dark:text-slate-200">
                                  {title}
                                </p>
                                <p className="text-xs text-slate-500 truncate mt-0.5 group-hover:whitespace-normal group-hover:break-words dark:text-slate-400">
                                  {content}
                                </p>
                              </button>
                            );
                          })}
                          {getFilteredDropdownData(menu.id).length === 0 && (
                            <p className="text-center p-4 text-xs text-slate-400">
                              Nenhum resultado.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-[730px] lg:min-h-[350px] grid-rows-2 lg:grid-rows-1">
                <div className="flex flex-col h-full border border-slate-200 rounded-2xl overflow-hidden shadow-sm dark:border-slate-700">
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-wrap gap-1 justify-between items-center shrink-0 dark:bg-slate-800/50 dark:border-slate-700">
                    <label className="text-sm font-bold text-slate-800 flex items-center gap-2 dark:text-slate-200">
                      <MessageSquare
                        size={18}
                        className="text-[#175676] dark:text-[#1FA697]"
                      />{" "}
                      Tratativa Final
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        disabled={isCurrentlyFinalized}
                        onClick={handleCallExtension}
                        className="text-xs font-bold text-slate-500 hover:text-[#175676] hover:bg-slate-200 px-2 py-1.5 rounded-lg transition-colors flex items-center gap-1 dark:hover:bg-slate-700 dark:hover:text-slate-200"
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
                      <EditorToolbar readOnly={isCurrentlyFinalized} label="tratativa" editorRef={tratativaRef} preview={preview.tratativa} togglePreview={()=>setPreview(prev=>({...prev,tratativa:!prev.tratativa}))} available={history.tratativa}
                        reset={()=>getDefaultTratativa(editorType)} />
                    </div>
                  </div>
                  <AttendanceEditor readOnly={isCurrentlyFinalized} id="tratativa-textarea" label="Tratativa Final" editorRef={tratativaRef}
                    preview={preview.tratativa} initialValue={form.tratativa} hint="Descreva o atendimento..."
                    onChange={(value,h)=>updateEditor('tratativa',value,h)}
                    {...editorEvents(tratativaRef)} />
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
                    <EditorToolbar readOnly={isCurrentlyFinalized} label="anotações" editorRef={notesRef} preview={preview.notes} togglePreview={()=>setPreview(prev=>({...prev,notes:!prev.notes}))} available={history.notes} reset={()=>''} />
                  </div>
                  <AttendanceEditor readOnly={isCurrentlyFinalized} id="anotacoes-textarea" label="Anotações Internas" editorRef={notesRef}
                    {...editorEvents(notesRef)} preview={preview.notes} initialValue={form.notes} hint="Notas privadas..."
                    onChange={(value,h)=>updateEditor('notes',value,h)} />
                </div>
              </div>
            </form>

            <div className="px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-3 shrink-0 dark:bg-slate-800/50 dark:border-slate-800">
              {context.number != null && (
                <button type="button" title="Copiar ID interno" aria-label={`Copiar ID interno ${context.number}`}
                  className="mr-auto flex items-center gap-1.5 whitespace-nowrap py-2 text-xs tabular-nums text-slate-500 hover:text-teal-700 dark:text-slate-400 dark:hover:text-teal-300"
                  onMouseDown={e=>e.preventDefault()}
                  onClick={()=>copyToClipboard(String(context.number),'ID interno copiado!')}>
                  ID interno: {context.number} <Copy size={14} aria-hidden="true" />
                </button>
              )}
              {saveError && <p role="alert" className="text-red-500 text-sm mr-auto">{saveError}</p>}
              {saveError && !isCurrentlyFinalized && (
                <button type="button" disabled={isSubmitting} className="text-sm underline dark:text-white"
                  onClick={()=>{
                    const current=readDraft(user.id);
                    if (!current || JSON.stringify(current.form)!==JSON.stringify(form)) {
                      setSaveError('Não foi possível confirmar a cópia local. Copie os dados antes de sair.');
                      return;
                    }
                    clearTimeout(timerRef.current);
                    session.current=null;
                    closeAttendance(true);
                  }}>Manter rascunho e sair</button>
              )}
              {isCurrentlyFinalized ? (
                <button
                  type="button"
                  onClick={async () => {
                    if (await copyToClipboard(form.tratativa, "Copiado e fechado!")) closeAttendance();
                  }}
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
                  className="px-6 py-2.5 rounded-xl font-bold text-white bg-[#175676] hover:bg-[#12435c] flex items-center gap-2 shadow-sm transition-colors text-sm dark:bg-[#1FA697] dark:hover:bg-[#188075] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <CheckCircle size={18} /> {isSubmitting ? "Finalizando..." : "Finalizar"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUICK ADD MODAL */}
      {isModalOpen && !isCurrentlyFinalized && emojiTarget && emojiTarget.owner===context.draftId &&
        <EmojiPicker target={emojiTarget} editorRef={tratativaRef} onClose={()=>setEmojiTarget(null)}/>}
      {isModalOpen && !isCurrentlyFinalized && isQuickAddOpen && quickAddForm.type==="emojis" &&
        <EmojiForm onClose={saved=>{setIsQuickAddOpen(false);setQuickAddForm(prev=>({...prev,type:"messages"}));if(saved)showToast("Emoji cadastrado.")}}/>}
      {isQuickAddOpen && quickAddForm.type!=="emojis" && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 dark:bg-slate-900 dark:border dark:border-slate-700">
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
            <form onSubmit={handleQuickAddSubmit} className="p-6 space-y-4">
              <select
                value={quickAddForm.type}
                onChange={(e) =>
                  setQuickAddForm((prev) => ({ ...prev, type: e.target.value }))
                }
                className="w-full bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] font-medium dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
              >
                <option value="messages">Mensagem</option>
                <option value="routes">Rota</option>
                <option value="links">Link</option>
                <option value="emojis">Emoji</option>
              </select>
              {quickAddForm.type === "messages" && (
                <div className="space-y-3">
                  <select
                    required
                    value={quickAddForm.topic}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        topic: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  >
                    <option value="">Selecione uma categoria...</option>
                    {dynamicCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Comando (opcional, ex: bomdia)"                    
                    value={quickAddForm.command || ""}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        command: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                  <input
                    required
                    placeholder="Título"
                    value={quickAddForm.title}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                  <textarea
                    required
                    placeholder="Conteúdo"
                    rows="3"
                    value={quickAddForm.content}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        content: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-3 rounded-xl outline-none focus:border-[#175676] resize-y dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  ></textarea>
                </div>
              )}
              {quickAddForm.type === "routes" && (
                <div className="space-y-3">
                  <input
                    placeholder="Comando (opcional, ex: bomdia)"
                    value={quickAddForm.command || ""}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        command: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                  <input
                    required
                    placeholder="Título"
                    value={quickAddForm.title}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                  <input
                    required
                    placeholder="Caminho exato"
                    value={quickAddForm.content}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        content: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                </div>
              )}
              {quickAddForm.type === "links" && (
                <div className="space-y-3">
                  <input
                    placeholder="Comando (opcional, ex: bomdia)"
                    value={quickAddForm.command || ""}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        command: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                  <input
                    required
                    placeholder="Título"
                    value={quickAddForm.title}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                  <input
                    required
                    type="url"
                    placeholder="URL"
                    value={quickAddForm.url}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({
                        ...prev,
                        url: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-50 border px-4 py-2.5 rounded-xl outline-none focus:border-[#175676] dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                </div>
              )}
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="submit"
                  className="bg-[#175676] hover:bg-[#12435c] text-white px-6 py-2.5 rounded-xl font-bold dark:bg-[#1FA697] dark:hover:bg-[#188075]"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
