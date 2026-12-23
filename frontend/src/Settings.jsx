import { usePendingAction } from './shared/usePendingAction';
import { LoadingIndicator, SkeletonList } from './shared/components/LoadingIndicator';
import {PasswordInput} from './FormFeedback';
import Template from './automation/Template'

import {lazy,Suspense} from 'react'
const Studio=lazy(()=>import('./automation/Studio'))
import {setSession, request as apiRequest} from './lib/api.js';
import './automation/studio.css'
import SecurityPanel from './SecurityPanel';
import KpiSettings from "./KpiSettings";
import DescriptionShortcutSettings from "./features/attendances/description/DescriptionShortcutSettings";
import { Target } from "lucide-react";
import { useState, useEffect, useContext, useRef } from "react";
import {
  User,
  Shield,
  Cpu,
  MessageSquareText,
  Save,
  CheckCircle2,
  Key,
  Bot,
  AlertCircle,
  Upload,
  PhoneCall,
  Ticket,
} from "lucide-react";
import { AuthContext } from "./contexts/auth";

const SystemSettings = lazy(() => import('./features/system/SystemSettings'));

export default function Settings({navigate,onGuard,initialTab="account",system,selectSystem}) {
  const { user } = useContext(AuthContext);
  const isAdmin = user.role === "admin";

  const { pending, track } = usePendingAction();
  const [section, changeSection] = useState(initialTab);
  const activeTab = system ? "system" : section;
  function setActiveTab(key) {
    if (system) selectSystem(null);
    changeSection(key);
  }
  const [preset,bind]=useState(null),templates=useRef({})
  function automate(p){bind(p);setActiveTab('studio')}
  const [accountSubTab, setAccountSubTab] = useState("profile");
  const [toast, setToast] = useState(null);

  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const fileInputRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // ================= ESTADOS =================
  const [defaultTratativas, setDefaultTratativas] = useState({
    phone: "",
    ticket: "",
  });
  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    avatar: user?.avatar || null,
  });
  const [passwordForm, setPasswordForm] = useState({
    current: "",
    new: "",
    confirm: "",
  });

  const [preferences, setPreferences] = useState('loading');
  useEffect(() => {
    if(activeTab!=="attendances")return;
    const controller=new AbortController();
    const localPhone = localStorage.getItem("my_default_tratativa_phone:" + user.id) || "";
    const localTicket = localStorage.getItem("my_default_tratativa_ticket:" + user.id) || "";
    setDefaultTratativas({ phone: localPhone, ticket: localTicket });

    apiRequest("/api/settings/system",{signal:controller.signal})
      .then((res) => { if (!res.ok) throw Error(); return res.json(); })
      .then((data) => {
        if(controller.signal.aborted)return;
        const newTratativas = {
          phone: data.defaultTratativaPhone ?? localPhone,
          ticket: data.defaultTratativaTicket ?? localTicket,
        };
        setPreferences('ready');
        setDefaultTratativas(newTratativas);
        localStorage.setItem("my_default_tratativa_phone:" + user.id, newTratativas.phone);
        localStorage.setItem("my_default_tratativa_ticket:" + user.id, newTratativas.ticket);
      })
      .catch(() => {if(!controller.signal.aborted)setPreferences('failed')});
    return ()=>controller.abort();

  }, [user.id,activeTab]);

  // ================= HANDLERS DE SISTEMA =================
  const handleSaveAttendances = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest("/api/settings/system", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultTratativaPhone: defaultTratativas.phone,
          defaultTratativaTicket: defaultTratativas.ticket,templates:templates.current,
        }),
      });
      if (res.ok) {
        localStorage.setItem("my_default_tratativa_phone:" + user.id, defaultTratativas.phone);
        localStorage.setItem("my_default_tratativa_ticket:" + user.id, defaultTratativas.ticket);
        templates.current={}
        showToast("Tratativas padrão salvas!");
      } else showToast("Não foi possível salvar as tratativas. Confira o limite de 2.000 caracteres.");
    } catch {
      showToast("Erro ao salvar. Verifique a conexão.");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError("");

    if (!profileForm.name.trim())
      return setProfileError("O nome não pode ficar vazio.");

    try {
      const res = await apiRequest("/api/me/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileForm.name }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Erro ao atualizar perfil.");

      showToast("Perfil atualizado! Atualize a página para ver o novo nome.");
    } catch (err) {
      setProfileError(err.message);
    }
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setProfileError(
        "A imagem é muito grande. O tamanho máximo permitido é 2MB.",
      );
      return;
    }

    setProfileError("");

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result;

      try {
        const res = await apiRequest("/api/me/avatar", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ avatar: base64String }),
        });

        if (!res.ok) throw new Error("Erro ao salvar imagem");

        setProfileForm((prev) => ({ ...prev, avatar: base64String }));
        showToast("Foto de perfil atualizada!");

        setTimeout(() => window.location.reload(), 1500);
      } catch {
        setProfileError("Falha ao enviar a imagem para o servidor.");
      }
    };
    reader.readAsDataURL(file);
  };

  // ================= MINHA CONTA: SEGURANÇA =================
  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPasswordError("");

    if (passwordForm.new !== passwordForm.confirm) {
      return setPasswordError("As novas senhas não coincidem!");
    }

    const pwd = passwordForm.new;
    if (pwd.length < 8)
      return setPasswordError("A senha deve ter no mínimo 8 caracteres.");
    if (!/[A-Z]/.test(pwd))
      return setPasswordError(
        "A senha deve ter no mínimo uma letra maiúscula.",
      );
    if (!/[a-z]/.test(pwd))
      return setPasswordError(
        "A senha deve ter no mínimo uma letra minúscula.",
      );
    if (!/[0-9]/.test(pwd))
      return setPasswordError("A senha deve ter no mínimo um número.");
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(pwd))
      return setPasswordError(
        "A senha deve ter no mínimo um caractere especial (!@#$...).",
      );

    try {
      const res = await apiRequest("/api/me/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldPassword: passwordForm.current,
          newPassword: passwordForm.new,
        }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Erro ao atualizar senha.");

      setSession('',true);
      window.dispatchEvent(new CustomEvent('auth:token-expired',{detail:{message:'Senha alterada. Entre novamente.'}}));
      setPasswordForm({ current: "", new: "", confirm: "" });
    } catch (err) {
      setPasswordError(err.message);
    }
  };

  // ================= ADMIN: GERENCIAR USUÁRIOS =================
  return (
    <div className="flex flex-col md:flex-row gap-4 animate-in fade-in duration-500 w-full max-w-[1980px] mx-auto mt-4 px-4 sm:px-6">
      {toast && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 w-max max-w-[92vw] pointer-events-none break-words bg-slate-800 text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 z-[100] dark:bg-slate-800 dark:border dark:border-slate-700">
          <CheckCircle2 className="h-5 w-5 text-[#1FA697]" />
          <span className="font-medium text-sm">{toast}</span>
        </div>
      )}

      {/* SIDEBAR DE NAVEGAÇÃO */}
      <div className="w-full md:w-[208px] shrink-0 flex flex-col gap-2">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 px-2 dark:text-slate-500">
          Configurações
        </h2>

        <button
          onClick={() => navigate(()=>setActiveTab("account"))}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-all ${activeTab === "account" ? "bg-white text-[#175676] shadow-sm border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-[#1FA697]" : "text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"}`}
        >
          <User size={18} /> Minha Conta
        </button>

        <button
          onClick={() => navigate(()=>setActiveTab("attendances"))}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-all ${activeTab === "attendances" ? "bg-white text-[#175676] shadow-sm border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-[#1FA697]" : "text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"}`}
        >
          <MessageSquareText size={18} /> Atendimentos
        </button>

        <button
          onClick={() => navigate(()=>setActiveTab("kpi"))}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-all ${activeTab === "kpi" ? "bg-teal-50 text-teal-800 shadow-sm border border-teal-100 dark:bg-slate-800 dark:border-slate-700 dark:text-[#1FA697]" : "text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"}`}
        >
          <Target size={18} /> KPI
        </button>

        <button type="button" onClick={()=>navigate(()=>automate(null))} className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-all ${activeTab === "studio" ? "bg-teal-50 text-teal-800 shadow-sm border border-teal-100 dark:bg-slate-800 dark:border-slate-700 dark:text-[#1FA697]" : "text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"}`}><Bot size={18}/>Automações e Hub</button>
        <button type="button" onClick={()=>navigate(()=>setActiveTab("securityCenter"))}
          className={'flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm text-left '+(activeTab==='securityCenter'?'bg-teal-50 text-teal-800 dark:bg-slate-800 dark:text-teal-300':'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800')}>
          <Shield size={18} className="shrink-0"/> Segurança e infraestrutura
        </button>
          <button
            onClick={() => !system && navigate(()=>selectSystem(user.role === "admin" ? "geral" : "console"))}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-sm transition-all ${activeTab === "system" ? "bg-white text-[#175676] shadow-sm border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-[#1FA697]" : "text-slate-600 hover:bg-slate-200/50 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200"}`}
          >
            <Cpu size={18} /> Sistema
          </button>
      </div>

      {/* ÁREA DE CONTEÚDO */}
      <div className="flex-1 min-w-0 w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-3 lg:p-4 dark:bg-slate-800 dark:border-slate-700 min-h-[500px]">
        {/* ================= ABA: MINHA CONTA ================= */}
        {activeTab==='studio'&&<Suspense fallback={<LoadingIndicator block size="lg" label="Abrindo Automação e Hub" />}><Studio initial={preset} {...{navigate,onGuard,showToast}}/></Suspense>}
        {activeTab === "securityCenter" && <SecurityPanel key={user.id} userId={user.id} admin={isAdmin}/>}
        {activeTab === "account" && (
          <div className="space-y-6 animate-in fade-in w-full">
            <div className="flex items-center gap-4 border-b border-slate-200 pb-4 dark:border-slate-700 w-full">
              <button
                onClick={() => {
                  setAccountSubTab("profile");
                  setProfileError("");
                }}
                className={`text-sm font-bold pb-4 -mb-[17px] border-b-2 transition-colors ${accountSubTab === "profile" ? "border-[#1FA697] text-[#175676] dark:text-[#1FA697]" : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"}`}
              >
                Perfil
              </button>
              <button
                onClick={() => {
                  setAccountSubTab("security");
                  setPasswordError("");
                }}
                className={`text-sm font-bold pb-4 -mb-[17px] border-b-2 transition-colors ${accountSubTab === "security" ? "border-[#1FA697] text-[#175676] dark:text-[#1FA697]" : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"}`}
              >
                Segurança
              </button>
            </div>

            {accountSubTab === "profile" && (
              <form
                onSubmit={e => track('handleSaveProfile', handleSaveProfile)(e)}
                className="space-y-5 max-w-lg animate-in slide-in-from-right-4"
              >
                {profileError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-600 text-sm font-bold dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-400">
                    <AlertCircle size={16} /> {profileError}
                  </div>
                )}

                <div className="flex items-center gap-4 mb-6">
                  <div className="h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center border border-slate-200 dark:bg-slate-900/50 dark:border-slate-700 text-2xl font-bold text-[#175676] dark:text-[#1FA697] uppercase shrink-0 overflow-hidden">
                    {profileForm.avatar ? (
                      <img
                        src={profileForm.avatar}
                        alt="Avatar"
                        className="w-full h-full object-cover"
                      />
                    ) : profileForm.name ? (
                      profileForm.name.charAt(0)
                    ) : (
                      "U"
                    )}
                  </div>
                  <div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={handleAvatarChange}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current.click()}
                      className="text-sm font-semibold text-[#1FA697] hover:underline flex items-center gap-1.5"
                    >
                      <Upload size={14} /> Alterar foto
                    </button>
                    <p className="text-[10px] text-slate-400 mt-1">
                      JPG, PNG. Máx 2MB.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5 dark:text-slate-300">
                    Nome de Exibição
                  </label>
                  <input
                    value={profileForm.name}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, name: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-[#175676]/20 focus:border-[#175676] transition-all text-sm dark:bg-slate-900/50 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5 dark:text-slate-300">
                    E-mail de Login
                  </label>
                  <input
                    type="email"
                    disabled
                    value={profileForm.email}
                    className="w-full bg-slate-100 border border-slate-200 px-4 py-3 rounded-xl outline-none text-sm text-slate-500 cursor-not-allowed dark:bg-slate-900 dark:border-slate-800 dark:text-slate-500"
                  />
                  <p className="text-xs text-slate-400 mt-1">
                    O e-mail de login não pode ser alterado por segurança.
                  </p>
                </div>
                <button
                  disabled={pending('handleSaveProfile')} aria-busy={pending('handleSaveProfile')} type="submit"
                  className="bg-[#175676] hover:bg-[#114058] text-white px-8 py-3 rounded-xl text-sm font-bold transition-colors shadow-sm flex items-center gap-2 dark:bg-[#1FA697] dark:hover:bg-[#188075]"
                >{pending('handleSaveProfile') ? <LoadingIndicator tone="inherit" label="Salvando" /> : <Save size={16} />} Salvar Perfil
                </button>
              </form>
            )}

            {accountSubTab === "security" && (
              <form
                onSubmit={e => track('handleSavePassword', handleSavePassword)(e)}
                className="space-y-5 max-w-lg animate-in slide-in-from-left-4"
              >
                {passwordError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-600 text-sm font-bold dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-400">
                    <AlertCircle size={16} /> {passwordError}
                  </div>
                )}

                <div>
                  <label htmlFor="account-current" className="block text-sm font-semibold text-slate-700 mb-1.5 dark:text-slate-300">
                    Senha Atual
                  </label>
                  <PasswordInput id="account-current" autoComplete="current-password"
                    required
                    value={passwordForm.current}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        current: e.target.value,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-[#175676]/20 focus:border-[#175676] transition-all text-sm dark:bg-slate-900/50 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                </div>
                <div>
                  <label htmlFor="account-new" className="block text-sm font-semibold text-slate-700 mb-1.5 dark:text-slate-300">
                    Nova Senha
                  </label>
                  <PasswordInput id="account-new" autoComplete="new-password"
                    required
                    value={passwordForm.new}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, new: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-[#175676]/20 focus:border-[#175676] transition-all text-sm dark:bg-slate-900/50 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                </div>
                <div>
                  <label htmlFor="account-confirm" className="block text-sm font-semibold text-slate-700 mb-1.5 dark:text-slate-300">
                    Confirmar Nova Senha
                  </label>
                  <PasswordInput id="account-confirm" autoComplete="new-password"
                    required
                    value={passwordForm.confirm}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        confirm: e.target.value,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl outline-none focus:ring-2 focus:ring-[#175676]/20 focus:border-[#175676] transition-all text-sm dark:bg-slate-900/50 dark:border-slate-700 dark:text-slate-200 dark:focus:border-[#1FA697]"
                  />
                </div>
                <button
                  disabled={pending('handleSavePassword')} aria-busy={pending('handleSavePassword')} type="submit"
                  className="bg-[#175676] hover:bg-[#114058] text-white px-8 py-3 rounded-xl text-sm font-bold transition-colors shadow-sm flex items-center gap-2 dark:bg-[#1FA697] dark:hover:bg-[#188075]"
                >{pending('handleSavePassword') ? <LoadingIndicator tone="inherit" label="Salvando" /> : <Key size={16} />} Atualizar Senha
                </button>
              </form>
            )}
          </div>
        )}

        {/* === ABA: ATENDIMENTOS === */}
        {activeTab === "attendances" && (
          <div className="space-y-6 animate-in fade-in">
            <div className="border-b border-slate-200 pb-4 mb-6 dark:border-slate-700">
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
                Tratativas Padrão por Tipo
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                Configure tratativas específicas para cada tipo de atendimento.
              </p>
            </div>
            {preferences === 'loading' ? <SkeletonList variant="panel" count={1} label="Carregando preferências" /> : <>
              {preferences === 'failed' && <p role="alert">Falha ao consultar preferências. Confira os campos antes de salvar.</p>}
              <form
              onSubmit={e => track('handleSaveAttendances', handleSaveAttendances)(e)}
              className="space-y-8 w-full max-w-4xl"
            >
              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <PhoneCall size={16} className="text-blue-600 dark:text-blue-400" />
                  Tratativa Padrão - Ligações
                </label>
                <Template id="tratativa-phone" register={(key,data)=>{templates.current[key]=data}} value={defaultTratativas.phone} on={v=>setDefaultTratativas({...defaultTratativas,phone:v})}/>
              </div>

              <div className="space-y-3">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Ticket size={16} className="text-purple-600 dark:text-purple-400" />
                  Tratativa Padrão - Tickets
                </label>
                <Template id="tratativa-ticket" register={(key,data)=>{templates.current[key]=data}} value={defaultTratativas.ticket} on={v=>setDefaultTratativas({...defaultTratativas,ticket:v})}/>
              </div>

              <button
                disabled={pending('handleSaveAttendances')} aria-busy={pending('handleSaveAttendances')} type="submit"
                className="bg-[#175676] hover:bg-[#114058] text-white px-8 py-3 rounded-xl text-sm font-bold transition-colors shadow-sm flex items-center gap-2 dark:bg-[#1FA697] dark:hover:bg-[#188075]"
              >{pending('handleSaveAttendances') ? <LoadingIndicator tone="inherit" label="Salvando" /> : <Save size={16} />} Salvar Preferências
              </button>
            </form></>}
            <DescriptionShortcutSettings automate={automate} showToast={showToast} />
          </div>
        )}

        {activeTab === "kpi" && <KpiSettings onGuard={onGuard} showToast={showToast} />}

        {activeTab === "system" && (
          <Suspense fallback={<SkeletonList variant="panel" count={2} label="Abrindo Sistema" />}>
            <SystemSettings {...{user, navigate, onGuard, showToast, system, selectSystem}} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
