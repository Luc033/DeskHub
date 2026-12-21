import { Skeleton, SkeletonList } from './shared/components/LoadingIndicator';
import {request as apiRequest} from './lib/api.js';
import React, { useState, useMemo, useEffect } from 'react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, ReferenceLine
} from 'recharts';
import { LayoutDashboard, Calendar, CalendarDays, PhoneCall, Ticket, Coffee, Activity, AlertCircle, Target, PartyPopper } from 'lucide-react';

import { operationalDate, weekOfMonth, indexHistory, buildMonthData, groupWeeks, totals, averages } from './lib/kpi';

const formatTime = minutes => Math.floor(Math.round(minutes) / 60) + 'h ' + Math.round(minutes) % 60 + 'm';
const formatHoursMinutes = minutes => Math.floor(Math.round(minutes) / 60) + 'h' + String(Math.round(minutes) % 60).padStart(2, '0');

const meses = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

// Paleta de Cores Refinadas
const colors = {
  ligacoes: '#3b82f6', // blue-500
  tickets: '#8b5cf6',  // violet-500
  pausas: '#f59e0b',   // amber-500
  taxa: '#10b981'      // emerald-500
};

export default function Kpi() {
  const today = operationalDate();
  const [anoAtual, month, day] = today.split('-').map(Number);
  const mesAtual = month - 1;
  const semanaAtual = weekOfMonth(anoAtual, mesAtual, day);
  const [viewMode, setViewMode] = useState('mensal');
  const [selectedYear, setSelectedYear] = useState(anoAtual);
  const [selectedMonth, setSelectedMonth] = useState(mesAtual);
  const [week, setSelectedWeek] = useState(semanaAtual);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load(path) {
      const response = await apiRequest('/api/' + path, {signal: controller.signal});
      if (!response.ok) throw new Error(path);
      return response.json();
    }
    Promise.all([load('attendances'), load('kpis'), load('settings/kpi')])
      .then(([att, kpis, goals]) => {
        if (!controller.signal.aborted) { setData({records:indexHistory(att, kpis), goals}); setError(false); }
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    const sync = e => { if (['dh:kpis','dh:deleted'].includes(e.key)) retry(n => n+1); };
    window.addEventListener('storage', sync);
    return () => { controller.abort(); window.removeEventListener('storage', sync); };
  }, [attempt]);

  if (error) return <div role="alert" className="p-6 text-red-500">Falha ao carregar os KPIs. <button className="underline" onClick={() => { setError(false); retry(n => n+1); }}>Tentar novamente</button></div>;
  if (!data) return <div className="w-full p-6 max-w-7xl mx-auto space-y-6" role="status">
    <span className="sr-only">Carregando KPIs</span>
    <Skeleton variant="stat" />
    <Skeleton variant="panel" />
    <SkeletonList label="" count={4} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" />
    <SkeletonList label="" count={2} variant="panel" className="grid lg:grid-cols-2 gap-6" />
  </div>;

  return <Dashboard {...{anoAtual, mesAtual, semanaAtual, today, selectedYear, selectedMonth, week, viewMode,
    setSelectedYear, setSelectedMonth, setSelectedWeek, setViewMode, ...data}} />;
}

function Dashboard({anoAtual, mesAtual, semanaAtual, today, selectedYear, selectedMonth, week, viewMode,
  setSelectedYear, setSelectedMonth, setSelectedWeek, setViewMode, records, goals}) {
  const {dailyCallTarget:calls, dailyTicketTarget:tickets, attendanceRateTarget:rate, dailyPauseLimitMins:pause} = goals;
  const anosDisponiveis = useMemo(() => {
    const years = new Set([anoAtual-2, anoAtual-1, anoAtual, anoAtual+1, anoAtual+2]);
    records?.forEach((_, key) => years.add(Number(key.slice(0,4))));
    return [...years].sort((a,b) => a-b);
  }, [anoAtual, records]);

  const monthData = useMemo(() => buildMonthData(selectedYear, selectedMonth, records, goals),
    [selectedYear, selectedMonth, records, goals]);
  const monthlyGroupedData = groupWeeks(monthData, goals);
  const availableWeeks = monthlyGroupedData.map(row => row.semana);
  const selectedWeek = availableWeeks.includes(week) ? week : 1;
  const weeklyData = monthData.filter(d => d.semana === selectedWeek);
  const monthlyAverages = averages(monthlyGroupedData);
  const weeklyAverages = averages(weeklyData);
  const currentSummaryData = viewMode === 'mensal' ? monthData : weeklyData;
  const businessDays = currentSummaryData.filter(d => d.isDiaUtil).length;
  const totais = totals(currentSummaryData);
  const isTaxaBoa = totais.taxaAtendimento >= rate;
  const todayRow = currentSummaryData.find(d => d.key === today);
  const isCurrentMonthSelected = selectedYear === anoAtual && selectedMonth === mesAtual;
  const currentWeekLabel = 'Semana ' + semanaAtual;

  const renderMonthXAxisTick = ({ x, y, payload }) => {
    const isCurrentWeek = isCurrentMonthSelected && payload.value === currentWeekLabel;
    return (
      <text x={x} y={y + 16} textAnchor="middle" fill={isCurrentWeek ? colors.taxa : '#64748b'} fontSize={12}>
        {payload.value}
      </text>
    );
  };

  const renderWeeklyXAxisTick = ({ x, y, payload }) => {
    const tickValue = typeof payload.value === 'string' ? payload.value : String(payload.value);
    const [dayPart, datePart] = tickValue.split(' ');
    const isToday = datePart === todayRow?.dataStr;
    return (
      <text x={x} y={y + 12} textAnchor="middle" fill={isToday ? colors.taxa : '#64748b'} fontSize={12}>
        <tspan x={x} dy={0}>{dayPart}</tspan>
        <tspan x={x} dy={14}>{datePart}</tspan>
      </text>
    );
  };

  const metaDiariaTickets = todayRow?.isDiaUtil ? tickets : 0;
  const metaDiariaLigacoes = todayRow?.isDiaUtil ? calls : 0;
  const saldoAteOntem = todayRow ? todayRow.saldoAcumuladoTickets - (todayRow.ticketsAtendidos - metaDiariaTickets) : 0;
  const metaTicketsHoje = Math.max(0, metaDiariaTickets - saldoAteOntem - (todayRow?.ticketsAtendidos ?? 0));
  const precisaDeTicketsHoje = metaTicketsHoje > 0;
  const faltamLigacoes = todayRow?.isDiaUtil ? Math.max(0, metaDiariaLigacoes - todayRow.ligacoesAtendidas) : 0;

  return (
    <div className="min-h-full bg-transparent text-slate-800 font-sans p-6 animate-in fade-in">
      
      {/* Cabeçalho */}
      <div className="max-w-7xl mx-auto mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3 dark:text-slate-100">
            <LayoutDashboard className="text-emerald-600 dark:text-emerald-400" size={32} />
            DeskHub KPIs
          </h1>
          <p className="text-slate-500 mt-1 dark:text-slate-400">Acompanhamento de performance e metas</p>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-xl shadow-sm border border-slate-200 dark:bg-slate-900 dark:border-slate-800">
          <div className="flex bg-slate-100 p-1 rounded-lg dark:bg-slate-800">
            <button onClick={() => setViewMode('mensal')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${viewMode === 'mensal' ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-700 dark:text-emerald-400' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}`}>Visão Mensal</button>
            <button onClick={() => setViewMode('semanal')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${viewMode === 'semanal' ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-700 dark:text-emerald-400' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}`}>Visão Semanal</button>
          </div>
          <div className="w-px h-8 bg-slate-200 mx-1 hidden sm:block dark:bg-slate-700"></div>
          
          <div className="flex items-center gap-2 px-2">
            <CalendarDays size={18} className="text-slate-400" />
            <select className="bg-transparent text-sm font-medium text-slate-700 outline-none cursor-pointer dark:text-slate-300 dark:bg-slate-900" value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}>
              {anosDisponiveis.map((ano) => <option key={ano} value={ano}>{ano}</option>)}
            </select>
          </div>
          <div className="w-px h-8 bg-slate-200 mx-1 hidden sm:block dark:bg-slate-700"></div>

          <div className="flex items-center gap-2 px-2">
            <Calendar size={18} className="text-slate-400" />
            <select className="bg-transparent text-sm font-medium text-slate-700 outline-none cursor-pointer dark:text-slate-300 dark:bg-slate-900" value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))}>
              {meses.map((mes, idx) => <option key={mes} value={idx}>{mes}</option>)}
            </select>
          </div>
          {viewMode === 'semanal' && (
            <>
              <div className="w-px h-8 bg-slate-200 mx-1 dark:bg-slate-700"></div>
              <div className="flex items-center gap-2 px-2">
                <CalendarDays size={18} className="text-slate-400" />
                <select className="bg-transparent text-sm font-medium text-slate-700 outline-none cursor-pointer dark:text-slate-300 dark:bg-slate-900" value={selectedWeek} onChange={(e) => setSelectedWeek(Number(e.target.value))}>
                  {availableWeeks.map((sem) => <option key={sem} value={sem}>Semana {sem}</option>)}
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-6">

        {!currentSummaryData.some(d => d.hasData) && <p role="status" className="text-slate-500 dark:text-slate-300">Sem registros neste período.</p>}
        {todayRow && (
        <div className={`rounded-2xl p-6 shadow-md text-white border relative overflow-hidden transition-colors duration-500 ${!todayRow.isDiaUtil ? 'bg-slate-800 border-slate-700 dark:bg-slate-900 dark:border-slate-800' : 'bg-emerald-900 border-emerald-800 dark:bg-emerald-950 dark:border-emerald-900'}`}>
          <div className="absolute top-0 right-0 p-6 opacity-10">
            {!todayRow.isDiaUtil ? <PartyPopper size={120} /> : <Target size={120} />}
          </div>
          <div className="relative z-10">
            <h2 className={`${!todayRow.isDiaUtil ? 'text-slate-300' : 'text-emerald-200'} text-sm font-semibold tracking-wider uppercase mb-4 flex items-center gap-2`}><Activity size={16} /> Radar Operacional - {todayRow.labelDia}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className={`${!todayRow.isDiaUtil ? 'bg-slate-700/50 border-slate-600/50' : 'bg-emerald-800/50 border-emerald-700/50'} rounded-xl p-5 border`}>
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-lg font-medium flex items-center gap-2"><Ticket size={20} className={!todayRow.isDiaUtil ? 'text-slate-300' : 'text-emerald-300'} /> Banco de Tickets</h3>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${saldoAteOntem >= 0 ? 'bg-teal-500/20 text-teal-300' : 'bg-rose-500/20 text-rose-300'}`}>Saldo: {saldoAteOntem > 0 ? `+${saldoAteOntem}` : saldoAteOntem}</span>
                </div>
                <p className={`text-sm ${!todayRow.isDiaUtil ? 'text-slate-300' : 'text-emerald-200'} mb-3`}>Meta de hoje: <strong className="text-white">{metaDiariaTickets} tickets</strong></p>
                {!todayRow.isDiaUtil ? <div className="bg-teal-500/10 p-3 rounded-lg border border-teal-500/20 text-xs text-teal-300">Final de semana/feriado: tudo que fizer conta como superávit.</div> : precisaDeTicketsHoje ? <div className="bg-rose-500/10 p-3 rounded-lg border border-rose-500/20 text-sm text-white font-medium">Precisa de {metaTicketsHoje} tickets hoje para bater a meta + pendências.</div> : <div className="bg-teal-500/10 p-3 rounded-lg border border-teal-500/20 text-sm text-white font-medium">Meta de hoje coberta pelo superávit!</div>}
              </div>
              <div className={`${!todayRow.isDiaUtil ? 'bg-slate-700/50 border-slate-600/50' : 'bg-emerald-800/50 border-emerald-700/50'} rounded-xl p-5 border`}>
                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-lg font-medium flex items-center gap-2"><PhoneCall size={20} className={!todayRow.isDiaUtil ? 'text-slate-300' : 'text-emerald-300'} /> Meta de Ligações</h3>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-white">Exigida: {metaDiariaLigacoes}</span>
                </div>
                <p className={`text-sm ${!todayRow.isDiaUtil ? 'text-slate-300' : 'text-emerald-200'} mb-3`}>Progresso: {todayRow.ligacoesAtendidas} atendidas.</p>
                {todayRow.isDiaUtil && faltamLigacoes > 0 ? <div className="bg-amber-500/10 p-3 rounded-lg border border-amber-500/20 text-sm text-white">Faltam {faltamLigacoes} ligações para a meta de {calls}.</div> : <div className="bg-teal-500/10 p-3 rounded-lg border border-teal-500/20 text-sm text-white">Meta de ligações batida!</div>}
              </div>
            </div>
          </div>
        </div>

        )}

        <p className="text-sm text-slate-500 dark:text-slate-300">Metas do período · {businessDays * calls} ligações · {businessDays * tickets} tickets · {rate}% de atendimento · Pausa máxima {formatHoursMinutes(businessDays * pause)}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard title="Total Ligações" value={totais.ligacoesAtendidas} icon={PhoneCall} color="text-blue-500 dark:text-blue-400" />
          <SummaryCard title="Total Tickets" value={totais.ticketsAtendidos} icon={Ticket} color="text-violet-500 dark:text-violet-400" />
          <SummaryCard title="Tempo em Pausa" value={formatTime(totais.pausas)} icon={Coffee} color="text-amber-500 dark:text-amber-400" />
          <SummaryCard title="% Atendimento" value={`${totais.taxaAtendimento}%`} icon={isTaxaBoa ? Activity : AlertCircle} color={isTaxaBoa ? "text-emerald-500 dark:text-emerald-400" : "text-red-500 dark:text-red-400"} />
        </div>

        {/* GRÁFICOS */}
        {viewMode === 'mensal' ? (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col dark:bg-slate-900 dark:border-slate-800">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Resumo Mensal vs Metas Proporcionais</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">As metas consideram apenas os dias úteis ({meses[selectedMonth]} de {selectedYear})</p>
              </div>
              <div className="flex flex-wrap gap-4 text-xs font-medium">
                <div className="flex items-center gap-1.5 dark:text-slate-300">
                   <div className="w-3 h-3 bg-slate-400 rounded-sm"></div> Realizado
                </div>
                <div className="flex items-center gap-1.5 dark:text-slate-300">
                   <div className="w-3 h-3 border border-slate-400 bg-slate-400/20 rounded-sm" style={{ borderStyle: 'dashed' }}></div> Meta / Limite
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-4 text-xs text-slate-500 dark:text-slate-400">
                <span>Média Ligações: {monthlyAverages.ligacoesAtendidas}</span>
                <span>Média Tickets: {monthlyAverages.ticketsAtendidos}</span>
                <span>Média Pausas: {formatHoursMinutes(monthlyAverages.pausas)}</span>
                <span>Média Taxa: {monthlyAverages.taxaAtendimento}%</span>
              </div>
            </div>

            <div className="h-[500px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyGroupedData} margin={{ top: 10, right: 50, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="nome" axisLine={false} tickLine={false} tick={renderMonthXAxisTick} />
                  <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} />
                  <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: '#f59e0b' }} tickFormatter={formatHoursMinutes} />
                  <YAxis yAxisId="taxa" orientation="right" axisLine={false} tickLine={false} tick={{ fill: '#10b981' }} tickFormatter={(val) => `${val}%`} domain={[0, 100]} />
                  
                  <Tooltip 
                    cursor={{fill: 'rgba(148, 163, 184, 0.05)'}}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', backgroundColor: '#1e293b', color: '#fff' }}
                    formatter={(value, name) => {
                      if (name.includes("Pausas")) return [formatTime(value), name];
                      if (name.includes("%")) return [`${value}%`, name];
                      return [value, name];
                    }}
                  />
                  <Legend verticalAlign="top" align="right" wrapperStyle={{ paddingBottom: '20px' }} />
                  
                  {/* LIGAÇÕES: Realizado vs Meta */}
                  <Bar yAxisId="left" dataKey="ligacoesAtendidas" name="Ligações Atendidas" fill={colors.ligacoes} radius={[4, 4, 0, 0]} barSize={25} />
                  <Bar yAxisId="left" dataKey="metaLigacoes" name="Meta Ligações" fill={colors.ligacoes} fillOpacity={0.2} stroke={colors.ligacoes} strokeDasharray="3 3" radius={[4, 4, 0, 0]} barSize={25} />

                  {/* TICKETS: Realizado vs Meta */}
                  <Bar yAxisId="left" dataKey="ticketsAtendidos" name="Tickets Atendidos" fill={colors.tickets} radius={[4, 4, 0, 0]} barSize={25} />
                  <Bar yAxisId="left" dataKey="metaTickets" name="Meta Tickets" fill={colors.tickets} fillOpacity={0.2} stroke={colors.tickets} strokeDasharray="3 3" radius={[4, 4, 0, 0]} barSize={25} />

                  {/* PAUSAS: Realizado vs Meta (Eixo Direito) */}
                  <Bar yAxisId="right" dataKey="pausas" name="Tempo Pausas" fill={colors.pausas} radius={[4, 4, 0, 0]} barSize={25} />
                  <Bar yAxisId="right" dataKey="metaPausas" name="Limite Pausas" fill={colors.pausas} fillOpacity={0.2} stroke={colors.pausas} strokeDasharray="3 3" radius={[4, 4, 0, 0]} barSize={25} />

                  {/* TAXA DE ATENDIMENTO: Realizado e Meta (Eixo Taxa) */}
                  <ReferenceLine yAxisId="taxa" y={rate} stroke={colors.taxa} strokeDasharray="3 3" label={{ position: 'top', value: `Meta (${rate}%)`, fill: colors.taxa, fontSize: 10 }} />
                  <Line yAxisId="taxa" type="monotone" dataKey="taxaAtendimento" name="% Atendimento" stroke={colors.taxa} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Ligações e Tickets Semanais */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-[350px] flex flex-col lg:col-span-2 dark:bg-slate-900 dark:border-slate-800">
              <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-2 dark:text-slate-400">Evolução Diária</h3>
              <p className="text-xs text-slate-500 mb-4 dark:text-slate-400">Média: {weeklyAverages.ligacoesAtendidas} ligações / {weeklyAverages.ticketsAtendidos} tickets</p>
              <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weeklyData} margin={{ top: 20, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="xAxisLabel" axisLine={false} tickLine={false} tick={renderWeeklyXAxisTick} />
                    
                    {/* YAxis com domain manual para as linhas de Meta não cortarem */}
                    <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} domain={[0, dataMax => Math.max(calls+5, dataMax + 5)]} />
                    <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} domain={[0, dataMax => Math.max(tickets+2, dataMax + 2)]} />
                    
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', backgroundColor: '#1e293b', color: '#fff' }} />
                    
                    <ReferenceLine yAxisId="left" y={calls} stroke={colors.ligacoes} strokeDasharray="3 3" label={{ position: 'insideTopLeft', value: `Meta Ligações: ${calls}`, fill: colors.ligacoes, fontSize: 10 }} />
                    <ReferenceLine yAxisId="right" y={tickets} stroke={colors.tickets} strokeDasharray="3 3" label={{ position: 'insideTopRight', value: `Meta Tickets: ${tickets}`, fill: colors.tickets, fontSize: 10 }} />
                    
                    <Line yAxisId="left" type="monotone" dataKey="ligacoesAtendidas" name="Ligações" stroke={colors.ligacoes} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    <Line yAxisId="right" type="monotone" dataKey="ticketsAtendidos" name="Tickets" stroke={colors.tickets} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Pausas Semanais */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-[300px] flex flex-col dark:bg-slate-900 dark:border-slate-800">
              <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-2 dark:text-slate-400">Tempo em Pausa</h3>
              <p className="text-xs text-slate-500 mb-4 dark:text-slate-400">Média: {formatHoursMinutes(weeklyAverages.pausas)}</p>
              <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="xAxisLabel" axisLine={false} tickLine={false} tick={renderWeeklyXAxisTick} />
                    <YAxis axisLine={false} tickLine={false} tickFormatter={formatHoursMinutes} tick={{ fill: '#64748b' }} domain={[0, dataMax => Math.max(pause+30, dataMax + 30)]} />
                    <Tooltip formatter={(value) => [formatTime(value), 'Pausa']} contentStyle={{ borderRadius: '12px', border: 'none', backgroundColor: '#1e293b', color: '#fff' }} />
                    <ReferenceLine y={pause} stroke={colors.pausas} strokeDasharray="3 3" label={{ position: 'top', value: `Limite (${formatHoursMinutes(pause)})`, fill: colors.pausas, fontSize: 10 }} />
                    <Area type="monotone" dataKey="pausas" stroke={colors.pausas} fillOpacity={0.15} fill={colors.pausas} strokeWidth={3} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Taxa Atendimento */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 h-[300px] flex flex-col dark:bg-slate-900 dark:border-slate-800">
              <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-2 dark:text-slate-400">% Atendimento</h3>
              <p className="text-xs text-slate-500 mb-4 dark:text-slate-400">Média: {weeklyAverages.taxaAtendimento}%</p>
              <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weeklyData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="xAxisLabel" axisLine={false} tickLine={false} tick={renderWeeklyXAxisTick} />
                    <YAxis domain={[0, 100]} axisLine={false} tickLine={false} unit="%" tick={{ fill: '#64748b' }} />
                    <Tooltip formatter={(v) => [`${v}%`, 'Taxa']} contentStyle={{ borderRadius: '12px', border: 'none', backgroundColor: '#1e293b', color: '#fff' }} />
                    <ReferenceLine y={rate} stroke={colors.taxa} strokeDasharray="3 3" label={{ position: 'top', value: `Meta (${rate}%)`, fill: colors.taxa, fontSize: 10 }} />
                    <Line type="monotone" dataKey="taxaAtendimento" stroke={colors.taxa} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ title, value, icon, color }) {
  const Icon = icon;
  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 flex items-start justify-between dark:bg-slate-900 dark:border-slate-800">
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <h3 className="text-2xl font-bold text-slate-800 mt-1 dark:text-slate-100">{value}</h3>
      </div>
      <div className={`p-3 rounded-xl bg-slate-50 border border-slate-100 dark:bg-slate-800 dark:border-slate-700 shadow-sm ${color}`}>
        <Icon size={20} strokeWidth={2.5} />
      </div>
    </div>
  );
}
