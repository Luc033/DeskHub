import { useState, useEffect } from 'react';
import {
  Monitor,
  ChevronDown,
  Cpu,
  MemoryStick,
  HardDrive,
  Thermometer,
  CircuitBoard,
  Network,
  Globe,
  Container,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { motion as Motion, useReducedMotion } from 'motion/react';
import PanelDialog from '../../shared/components/PanelDialog';
import { json } from './api';
import './host.css';
const date = (t) => new Date(t).toLocaleString('pt-BR');
const number = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
function Gauge({ value }) {
  const reduced = useReducedMotion();
  return (
    <svg className="host-gauge" aria-hidden viewBox="0 0 100 56">
      <path d="M6 50a44 44 0 0 1 88 0" stroke="currentColor" opacity=".12" />
      <Motion.path
        d="M6 50a44 44 0 0 1 88 0"
        initial={false}
        animate={{ pathLength: value / 100 }}
        transition={{ duration: reduced ? 0 : 0.28 }}
        stroke="currentColor"
      />
    </svg>
  );
}
const origins = {
  cpu: 'Windows - Win32_Processor',
  temp: 'Windows - sensor de temperatura do processador',
  gpu: 'Windows - contadores dos motores 3D',
  network: 'Windows - interface de maior tráfego',
  latency: 'Teste TCP opcional - www.microsoft.com, porta 443',
  docker: 'Docker stats - contêineres do projeto',
  disks: 'Windows - volumes do servidor',
  memory: 'Windows - Win32_OperatingSystem',
  uptime: 'Windows - última inicialização',
};
export default function HostMonitor() {
  const [expanded, toggle] = useState(true);
  const [host, set] = useState(),
    [key, show] = useState(),
    [rev, reload] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    if (!expanded) return;
    let timer,
      pending = false;
    async function refresh() {
      clearTimeout(timer);
      if (document.hidden || pending) return;
      pending = true;
      try {
        const r = await json('security/telemetry', 'GET', null, ctrl.signal);
        if (!ctrl.signal.aborted) set(r.host);
      } catch {
        if (!ctrl.signal.aborted) set(null);
      }
      pending = false;
      if (!ctrl.signal.aborted && !document.hidden) timer = setTimeout(refresh, 30000);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [rev, expanded]);
  const m = host && !host.stale ? host.metrics : {};
  const cpu = m.cpu?.value,
    ram = m.memory?.value,
    net = m.network?.value,
    docker = m.docker?.value;
  const cards = [
    ['cpu', Cpu, 'CPU', cpu && cpu.percent + '%', cpu && cpu.mhz + ' MHz', cpu?.percent],
    [
      'memory',
      MemoryStick,
      'Memória RAM',
      ram && number((1 - ram.free / ram.total) * 100) + '%',
      ram && number(ram.total - ram.free) + ' de ' + number(ram.total) + ' GiB',
      ram && (1 - ram.free / ram.total) * 100,
    ],
    [
      'disks',
      HardDrive,
      'Armazenamento',
      m.disks?.value.map((d) => (
        <div key={d.scopes.join()}>
          <small>{d.scopes.join(' / ')}</small>
          <progress max={d.total} value={d.total - d.free} />
          <small>
            {number(d.free)} GiB livres de {number(d.total)}
          </small>
        </div>
      )),
    ],
    [
      'temp',
      Thermometer,
      'Temperatura',
      m.temp && number(m.temp.value) + ' °C',
      m.temp && 'Sensor do processador',
      m.temp && Math.min(100, m.temp.value),
    ],
    [
      'gpu',
      CircuitBoard,
      'GPU',
      m.gpu && number(m.gpu.value) + '%',
      m.gpu && 'Motor 3D mais ativo',
      m.gpu?.value,
    ],
    [
      'network',
      Network,
      'Rede',
      net && number(net.rx / 1024) + ' KiB/s',
      net && 'Envio ' + number(net.tx / 1024) + ' KiB/s',
    ],
    [
      'latency',
      Globe,
      'Internet',
      m.latency && m.latency.value + ' ms',
      m.latency && 'Conexão TCP',
    ],
    [
      'docker',
      Container,
      'Docker',
      docker && number(docker.percent) + '% CPU',
      docker && docker.count + ' contêineres / ' + number(docker.memory) + ' MiB',
    ],
    [
      'uptime',
      Clock,
      'Tempo de atividade',
      ram &&
        Math.floor(ram.uptime / 86400) +
          ' d ' +
          Math.floor((ram.uptime % 86400) / 3600) +
          ' h ' +
          Math.floor((ram.uptime % 3600) / 60) +
          ' min',
    ],
  ];
  const state =
    host === undefined
      ? 'Consultando'
      : !host
        ? 'Coletor indisponível'
        : host.stale
          ? 'Leitura desatualizada'
          : 'Coleta ativa';
  const selected = cards.find((c) => c[0] === key);
  const metric = m[key === 'uptime' ? 'memory' : key];
  const samples = !metric
    ? []
    : host?.history
        ?.map((h) =>
          key === 'cpu'
            ? h.cpu
            : key === 'memory' && ram && h.ram != null
              ? (1 - h.ram / ram.total) * 100
              : null,
        )
        .filter(Number.isFinite) || [];
  return (
    <section className="host-view">
      <div className="sys-row">
        <h3>
          <button
            type="button"
            className="host-toggle"
            aria-expanded={expanded}
            aria-controls="host-metrics"
            onClick={() => toggle(!expanded)}
          >
            <ChevronDown size={17} />
            <Monitor />
            Monitoramento do host
          </button>
        </h3>
        <small>Servidor Windows</small>
        <span>{state}</span>
        {host && <time>{date(host.checked)}</time>}
        <button
          className="dh-btn"
          onClick={() => {
            toggle(true);
            reload((x) => x + 1);
          }}
        >
          <RefreshCw size={15} />
          Atualizar
        </button>
      </div>
      <div className="host-cards" id="host-metrics" hidden={!expanded}>
        {cards.map(([id, icon, title, value, detail, gauge]) => {
          const Icon = icon;
          return (
            <button key={id} onClick={() => show(id)}>
              <span>
                <Icon size={17} />
                {title}
              </span>
              {gauge != null && <Gauge value={gauge} />}
              <strong>
                {value ?? (
                  <small>
                    {!host || host.stale
                      ? state
                      : ['temp', 'gpu'].includes(id)
                        ? 'Sem sensor compatível'
                        : 'Sem amostras'}
                  </small>
                )}
              </strong>
              <small>{detail}</small>
            </button>
          );
        })}
      </div>
      {selected && (
        <PanelDialog
          icon={selected[1]}
          title={selected[2]}
          description="Servidor Windows"
          onDismiss={() => show(null)}
        >
          {() => (
            <div className="host-detail">
              <strong>{selected[3] ?? 'Leitura indisponível'}</strong>
              <p>{selected[4]}</p>
              <p>Origem - {origins[key]}</p>
              {key === 'cpu' && cpu && (
                <>
                  <p>{cpu.model}</p>
                  <p>
                    Temperatura - {m.temp ? number(m.temp.value) + ' °C' : 'Sem leitura disponível'}
                  </p>
                </>
              )}
              {key === 'memory' && ram && <p>{number(ram.free)} GiB disponíveis</p>}
              <p>
                {metric
                  ? 'Última leitura - ' + date(metric.at)
                  : !host
                    ? 'O servidor não forneceu o relatório do coletor. Verifique a instalação e a pasta de relatórios.'
                    : host.stale
                      ? 'Relatório vencido. Verifique a execução do coletor.'
                      : ['temp', 'gpu'].includes(key)
                        ? 'O Windows não forneceu uma leitura de sensor compatível.'
                        : key === 'latency'
                          ? 'Teste opcional sem resultado disponível.'
                          : 'O coletor está ativo, mas esta métrica não tem amostras recentes.'}
              </p>
              {samples.length > 1 && (
                <svg aria-label="Últimas medições em percentual" viewBox="0 0 300 105">
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    points={samples
                      .map((v, i) => [(i * 300) / (samples.length - 1), 100 - v].join(','))
                      .join(' ')}
                  />
                </svg>
              )}
            </div>
          )}
        </PanelDialog>
      )}
    </section>
  );
}
