import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMonthData as build, groupWeeks as group, indexHistory, totals } from '../src/lib/kpi.js';

test('virada de ano, data civil, abertos e encerrados, taxa ponderada', () => {
  const history = indexHistory(
    [
      { openedAt: '2025-12-01T12:00Z', type: 'phone', status: 'in_progress' },
      { openedAt: '2026-01-01T02:59Z', type: 'phone', status: 'finalized' },
      { openedAt: '2026-01-01T03:00Z', type: 'ticket' },
    ],
    [{ date: '2025-12-31T00:00:00Z', missedCalls: 3, pausesMins: 61 }],
  );
  const dec = buildMonthData(2025, 11, history);
  assert.deepEqual(
    groupWeeks(dec).map((w) => w.semana),
    [1, 2, 3, 4, 5],
  );
  assert.equal(dec.at(-1).taxaAtendimento, 25);
  assert.equal(dec.at(-1).pausas, 61);
  assert.equal(totals(dec).taxaAtendimento, 40);
  assert.equal(totals(dec).ticketsAtendidos, 0);
  assert.equal(buildMonthData(2026, 0, history)[0].ticketsAtendidos, 1);
});

test('seis semanas, fevereiro bissexto e feriados', () => {
  const month = (y, m) => buildMonthData(y, m, new Map());
  assert.equal(groupWeeks(month(2025, 2)).length, 6);
  assert.equal(month(2024, 1).length, 29);
  assert.equal(month(2025, 3)[17].isFeriado, true);
  assert.equal(month(2025, 11)[24].isDiaUtil, false);
  assert.equal(month(2023, 10)[19].isFeriado, false);
  assert.equal(month(2024, 10)[19].isFeriado, true);
});

test('cada dia ocorre uma vez e toda segunda inicia uma semana', () => {
  for (let year = 2015; year <= 2027; year++)
    for (let month = 0; month < 12; month++) {
      const days = buildMonthData(year, month, new Map());
      assert.equal(new Set(days.map((d) => d.key)).size, days.length);
      days.forEach((d, i) => {
        if (i) assert.equal(d.semana, days[i - 1].semana + Number(d.dia === 'Segunda'));
        d.ligacoesAtendidas = 1;
        d.pausas = 7;
      });
      assert.deepEqual(totals(groupWeeks(days)), totals(days));
    }
});

const goals = { dailyCallTarget: 50, dailyTicketTarget: 2, dailyPauseLimitMins: 45 };
function buildMonthData(...args) {
  return build(...args, goals);
}
function groupWeeks(days) {
  return group(days, goals);
}
test('metas proporcionais à semana do Natal', () => {
  const week = groupWeeks(buildMonthData(2025, 11, new Map()))[3];
  assert.equal(week.metaLigacoes, 200);
  assert.equal(week.metaPausas, 180);
  assert.equal(week.metaTickets, 8);
});
