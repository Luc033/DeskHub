import { useId, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Columns3,
  SlidersHorizontal,
  Download,
  Maximize2,
  ExternalLink,
  FileText,
} from 'lucide-react';
import { Menu, Metric } from '../components/Fiscal';
import { display } from '../components/values';
import { titles } from './config';
export default function Results({ result, run, query, openNote, exportFile }) {
  const tableId = useId();
  const [extras, extra] = useState({ summary: false, totals: false, config: false });
  const [hidden, hide] = useState([]),
    [dense, density] = useState(false),
    [large, max] = useState(false),
    [q, set] = useState(query.search || ''),
    [range, rangeSet] = useState('searched'),
    [all, show] = useState(false),
    [metadata, meta] = useState(false);
  const { columns, rows, count, documents, items, filtered } = result,
    visible = columns.filter((k) => !hidden.includes(k)),
    { page = 0, size = 50 } = query;
  return (
    <div className={'nf-stack nf-box ' + (large ? 'fixed inset-2 overflow-auto z-50' : '')}>
      <div className="nf-row">
        <h3 className="mr-auto">Resultado da análise</h3>
        {query.detail && (
          <button onClick={() => run({ ...query, detail: null, page: 0 })}>Voltar aos grupos</button>
        )}
      </div>
      <div className="nf-metrics">
        {['Documentos considerados', 'Itens considerados', 'Registros filtrados', 'Linhas do resultado'].map(
          (title, i) => (
            <Metric key={title} title={title} value={[documents, items, filtered, count][i]} />
          ),
        )}
      </div>
      <div className="nf-row">
        <form
          className="nf-row mr-auto"
          onSubmit={(e) => {
            e.preventDefault();
            run({ ...query, page: 0, search: q });
          }}
        >
          <input
            type="search"
            aria-label="Pesquisar nos resultados" placeholder="Pesquisar nos resultados"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <button title="Pesquisar">
            <Search />
          </button>
        </form>
        <Menu label="Colunas" icon={Columns3}>
          {columns.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                disabled={visible.length === 1 && visible.includes(k)}
                checked={visible.includes(k)}
                onChange={() => hide(visible.includes(k) ? [...hidden, k] : hidden.filter((x) => x !== k))}
              />
              {titles[k]}
            </label>
          ))}
        </Menu>
        <Menu label="Visualização" icon={SlidersHorizontal}>
          <label>
            <input type="checkbox" checked={dense} onChange={() => density(!dense)} />
            Compacta
          </label>
        </Menu>
        <Menu label="Exportar" icon={Download}>
          <div className="space-y-2">
            <select aria-label="Recorte de exportação" value={range} onChange={(e) => rangeSet(e.target.value)}>
              <option value="all">Todos os registros</option>
              <option value="searched">Resultado pesquisado</option>
              <option value="page">Página atual</option>
            </select>
            <label>
              <input type="checkbox" checked={all} onChange={() => show(!all)} />
              Todas as colunas
            </label>
            <label>
              <input type="checkbox" checked={metadata} onChange={() => meta(!metadata)} />
              Metadados
            </label>
            {Object.entries({
              summary: 'Resumo da importação',
              inconsistencies: 'Relatório de inconsistências',
              totals: 'Totalizadores',
              config: 'Configuração da consulta',
            }).map(([key, text]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={extras[key]}
                  onChange={() => extra({ ...extras, [key]: !extras[key] })}
                />
                {text}
              </label>
            ))}
            {['xlsx', 'csv', 'json', 'pdf', 'txt'].map((format) => (
              <button
                key={format}
                onClick={() =>
                  exportFile({
                    ...query,
                    ...extras,
                    format,
                    range,
                    metadata,
                    visible: all ? columns : visible,
                  })
                }
              >
                {format.toUpperCase()}
              </button>
            ))}
          </div>
        </Menu>
        <button title="Tela cheia" onClick={() => max(!large)}>
          <Maximize2 />
        </button>
      </div>
      <div className="nf-scroll">
        <table>
          <thead>
            <tr>
              {visible.map((k, i) => (
                <th id={tableId + i} scope="col" key={k} aria-sort={k === query.sort ? (query.desc ? 'descending' : 'ascending') : undefined}>
                  <button
                    title={k}
                    onClick={() =>
                      run({ ...query, sort: k, desc: k === query.sort ? !query.desc : false, page: 0 })
                    }
                  >
                    {titles[k] || k}
                  </button>
                </th>
              ))}
              <th id={tableId + "actions"} scope="col">Ações</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} style={{ height: dense ? 36 : 44 }}>
                {visible.map((k, j) => (
                  <td key={k} headers={tableId + j}>{display(k.split('/').at(-1), r[k])}</td>
                ))}
                <td headers={tableId + "actions"}>
                  {r._key ? (
                    <button
                      onClick={() => {
                        set('');
                        run({ ...query, page: 0, detail: r._key, search: '' });
                      }}
                    >
                      Consultar registros
                    </button>
                  ) : (
                    <div className="nf-row">
                      <button title="Abrir no leitor de XML" onClick={() => openNote(r)}>
                        <FileText />
                        Abrir
                      </button>
                      <button title="Abrir em nova aba" onClick={() => openNote(r, true)}>
                        <ExternalLink />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              {visible.map((k, i) => (
                <td key={k} headers={tableId + "total " + tableId + i}>
                  {result.totals[k] != null ? display(k.split('/').at(-1), result.totals[k]) : ''}
                </td>
              ))}
              <th id={tableId + "total"} scope="row">Total geral</th>
            </tr>
          </tfoot>
        </table>
      </div>
      {!count && <p>Nenhum resultado com os filtros atuais.</p>}
      <div className="nf-row">
        <select
          value={size}
          aria-label="Registros por página"
          onChange={(e) => run({ ...query, page: 0, size: +e.target.value })}
        >
          {[25, 50, 100, 250].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <button
          disabled={!page}
          aria-label="Página anterior"
          onClick={() => run({ ...query, page: page - 1 })}
        >
          <ChevronLeft />
        </button>
        Página {page + 1} de {Math.max(1, Math.ceil(count / size))}
        <button
          disabled={(page + 1) * size >= count}
          aria-label="Próxima página"
          onClick={() => run({ ...query, page: page + 1 })}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}
