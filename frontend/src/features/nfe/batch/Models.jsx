import { useState, useEffect } from 'react';
import { LayoutTemplate } from 'lucide-react';
import PanelDialog from '../../../shared/components/PanelDialog';
import { request } from '../../../lib/api';
import { call, defaults, download, titles } from './config';
export default function Models({ config, apply, close }) {
  const [saved, set] = useState({ items: [] }),
    [err, fail] = useState(''),
    [name, rename] = useState(config.name),
    [mode, review] = useState(''),
    [people, users] = useState([]),
    [everyone, all] = useState(false),
    [ids, select] = useState([]);
  const [choices, choose] = useState(
    config.filters.map((f) =>
      f.parameter || !/\/(CFOP|CST|CSOSN|cClassTrib|p[A-Z]\w*|UF|NCM|CEST)$/.test(f.key)
        ? 'parameter'
        : 'fixed',
    ),
  );
  useEffect(() => {
    call('models')
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  async function save(action) {
    try {
      const filters = config.filters.flatMap((f, i) =>
        choices[i] === 'remove'
          ? []
          : choices[i] === 'parameter'
            ? ['present', 'missing', 'zero'].includes(f.op)
              ? [f]
              : [{ ...f, parameter: true, value: '', end: '' }]
            : [{ ...f, parameter: false }],
      );
      const model = {
        ...config,
        name,
        filters:
          action === 'copy'
            ? config.filters.map((f) => ({ ...f, parameter: f.parameter && !f.value }))
            : filters,
      };
      if (!name.trim()) throw Error('Informe o nome do modelo.');
      if (action === 'file')
        download('modelo-fiscal.json', new Blob([JSON.stringify(model)], { type: 'application/json' }));
      else
        await call('models', {
          config: model,
          publish: action === 'share',
          reviewed: true,
          everyone,
          audience: everyone ? [] : ids,
        });
      close();
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <PanelDialog wide title="Modelos de análise" icon={LayoutTemplate} onDismiss={close}>
      {() => (
        <div className="nf nf-stack">
          {err && (
            <p role="alert" className="text-red-500">
              {err}
            </p>
          )}
          <input
            maxLength={90}
            placeholder="Nome do modelo"
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
          {!mode ? (
            <>
              <div className="nf-row">
                <button onClick={() => save('copy')}>Salvar cópia personalizada</button>
                <button onClick={() => review('file')}>Exportar modelo</button>
                {saved.admin && (
                  <button
                    onClick={async () => {
                      try {
                        const r = await request('/api/resources/users');
                        const data = await r.json();
                        users(data);
                        review('share');
                      } catch {
                        fail('Falha ao carregar os destinatários.');
                      }
                    }}
                  >
                    Publicar na Biblioteca
                  </button>
                )}
                <label>
                  Importar modelo
                  <input
                    type="file"
                    accept=".json"
                    onChange={async (e) => {
                      try {
                        const f = e.target.files[0];
                        if (f.size > 100000) throw Error();
                        const config = JSON.parse(await f.text());
                        await call('models', { config });
                        set(await call('models'));
                      } catch {
                        fail('Arquivo de modelo inválido.');
                      }
                    }}
                  />
                </label>
              </div>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ...saved.items.filter((r) => !r.shared || r.available),
                  ...defaults.map((config) => ({ config, system: true })),
                ].map((r, i) => (
                  <button key={i} className="flex-col !items-start text-left" onClick={() => apply(r.config)}>
                    <small>{r.system ? 'DeskHub' : r.shared ? 'Biblioteca compartilhada' : 'Pessoal'}</small>
                    {r.config.name}
                    <small>{r.config.scope === 'item' ? 'Itens' : 'Notas fiscais'}</small>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h3>Revisar filtros antes de distribuir</h3>
              {config.filters.map((f, i) => (
                <label key={i}>
                  {titles[f.key]} ({f.op}) {f.value} {f.end}
                  <select
                    value={choices[i]}
                    onChange={(e) => choose(choices.map((v, j) => (j === i ? e.target.value : v)))}
                  >
                    <option value="parameter">Parametrizar</option>
                    <option value="fixed">Manter valor</option>
                    <option value="remove">Remover</option>
                  </select>
                </label>
              ))}
              {mode === 'share' && (
                <>
                  <label>
                    <input type="checkbox" checked={everyone} onChange={() => all(!everyone)} />
                    Todos os usuários
                  </label>
                  {!everyone &&
                    people.map((p) => (
                      <label key={p.id}>
                        <input
                          type="checkbox"
                          checked={ids.includes(p.id)}
                          onChange={() =>
                            select(ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id])
                          }
                        />
                        {p.name}
                      </label>
                    ))}
                </>
              )}
              <div className="nf-row">
                <button onClick={() => review('')}>Voltar</button>
                <button className="nf-primary" onClick={() => save(mode)}>
                  {mode === 'share' ? 'Confirmar publicação' : 'Exportar modelo'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </PanelDialog>
  );
}
