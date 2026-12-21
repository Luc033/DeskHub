import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('Indicador único, estados de gravação e histórico', async () => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { default: Status } = await vite.ssrLoadModule('/src/SaveStatus.jsx');
    const render = (props) => renderToStaticMarkup(createElement(Status, props));
    for (const [props, label] of [
      [{ state: 'Salvo' }, 'Salvo'],
      [{ state: 'Salvando…' }, 'Salvando…'],
      [{ state: 'Alterações pendentes' }, 'Alterações pendentes'],
      [
        { state: 'Rascunho recuperado - alterações pendentes' },
        'Rascunho recuperado - alterações pendentes',
      ],
      [{ busy: true, finishing: true }, 'Finalizando…'],
      [{ busy: true }, 'Salvando…'],
      [{ error: 'Servidor indisponível' }, 'Sem conexão'],
      [{ error: 'Atendimento alterado' }, 'Conflito de edição'],
      [{ error: 'Falha ao salvar atendimento' }, 'Falha ao salvar'],
      [{ error: 'Sessão expirada' }, 'Sessão inválida'],
      [{ error: 'Preencha a tratativa' }, 'Revise os campos'],
      [{ error: 'Falha', finalized: true }, 'Falha na cópia'],
    ]) {
      const html = render(props);
      assert.equal(html.split('<button').length, 2);
      assert.ok(html.includes('aria-label="' + label + '"'), label);
      assert.ok(html.includes(props.error ? 'role="alert"' : 'role="status"'));
      assert.equal(html.includes('dh-loading'), !!props.busy || props.state === 'Salvando…');
    }
    assert.equal(render({ finalized: true, state: 'Salvo' }), '');
  } finally {
    await vite.close();
  }
});
