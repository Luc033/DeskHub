const clock = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' });
const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function operationalDate(value = new Date()) {
  const instant = new Date(value);
  return Number.isFinite(instant.getTime()) ? clock.format(instant) : null;
}

// Datas civis são manipuladas em UTC somente para aritmética de calendário.
export function weekOfMonth(year, month, day) {
  const offset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  return 1 + Math.floor((offset + day - 1) / 7);
}

// Calendário nacional local, sem depender de serviços externos ou pontos facultativos.
function holidays(year) {
  const dates = new Set(['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '12-25']);
  if (year >= 2024) dates.add('11-20');
  // Páscoa gregoriana (algoritmo de Meeus/Jones/Butcher), menos dois dias.
  const a = year % 19,
    b = Math.floor(year / 100),
    c = year % 100;
  const f = Math.floor((b + 8) / 25);
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - f + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  dates.add(new Date(Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) - 1)).toISOString().slice(5, 10));
  return dates;
}

function empty() {
  return { ligacoesAtendidas: 0, ligacoesPerdidas: 0, ticketsAtendidos: 0, pausas: 0 };
}

export function indexHistory(attendances, kpis) {
  const records = new Map();
  function row(key) {
    if (!records.has(key)) records.set(key, empty());
    return records.get(key);
  }
  for (const att of attendances) {
    const key = operationalDate(att.openedAt ?? att.createdAt ?? att.updatedAt ?? att.opened_at ?? '');
    if (!key) throw new Error('Data de atendimento inválida');
    // Contar por abertura, inclusive em andamento.
    if (att.type === 'phone') row(key).ligacoesAtendidas++;
    if (att.type === 'ticket') row(key).ticketsAtendidos++;
  }
  for (const kpi of kpis) {
    const day = row(kpi.date.slice(0, 10));
    day.ligacoesPerdidas = kpi.missedCalls;
    day.pausas = kpi.pausesMins;
  }
  return records;
}

function rate({ ligacoesAtendidas, ligacoesPerdidas }) {
  const total = ligacoesAtendidas + ligacoesPerdidas;
  return total ? (100 * ligacoesAtendidas) / total : 0;
}

export function buildMonthData(year, month, records, goals) {
  const calendar = holidays(year);
  let balance = 0;
  return Array.from({ length: new Date(Date.UTC(year, month + 1, 0)).getUTCDate() }, (_, i) => {
    const date = new Date(Date.UTC(year, month, i + 1));
    const key = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();
    const dia = weekdays[weekday];
    const isFeriado = calendar.has(key.slice(5));
    const isDiaUtil = weekday > 0 && weekday < 6 && !isFeriado;
    const data = records.get(key) ?? empty();
    balance += data.ticketsAtendidos - (isDiaUtil ? goals.dailyTicketTarget : 0);
    const dataStr = key.slice(8) + '/' + key.slice(5, 7);
    return {
      ...data,
      key,
      dia,
      dataStr,
      isDiaUtil,
      isFeriado,
      hasData: records.has(key),
      semana: weekOfMonth(year, month, i + 1),
      saldoAcumuladoTickets: balance,
      labelDia: isFeriado ? dia + ' (Feriado)' : dia,
      xAxisLabel: dia.slice(0, 3) + '. ' + dataStr,
      taxaAtendimento: Number(rate(data).toFixed(2)),
    };
  });
}

export function totals(rows) {
  const result = empty();
  for (const key of Object.keys(result)) {
    result[key] = rows.reduce((sum, row) => sum + row[key], 0);
  }
  return { ...result, taxaAtendimento: Number(rate(result).toFixed(1)) };
}

export function groupWeeks(days, goals) {
  const weeks = new Map();
  for (const day of days) {
    if (!weeks.has(day.semana)) weeks.set(day.semana, []);
    weeks.get(day.semana).push(day);
  }
  return Array.from(weeks, ([semana, rows]) => {
    const count = rows.filter((d) => d.isDiaUtil).length;
    return {
      semana,
      nome: 'Semana ' + semana,
      ...totals(rows),
      metaLigacoes: count * goals.dailyCallTarget,
      metaTickets: count * goals.dailyTicketTarget,
      metaPausas: count * goals.dailyPauseLimitMins,
    };
  });
}

export function averages(rows) {
  const result = totals(rows);
  for (const key of ['ligacoesAtendidas', 'ticketsAtendidos', 'pausas']) {
    const count = rows.filter((row) => row[key] > 0).length;
    result[key] = count ? Number((result[key] / count).toFixed(1)) : 0;
  }
  return result;
}
