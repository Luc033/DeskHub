import { Fragment } from 'react';
import { createPortal } from 'react-dom';
import { Keyboard, ArrowRight, ArrowLeft, ArrowDown, ArrowUp } from 'lucide-react';
import PanelDialog from '../../../shared/components/PanelDialog';
const arrows = { Left: ArrowLeft, Right: ArrowRight, Down: ArrowDown, Up: ArrowUp };
import { navigation, commands } from './commands';
export function Keys({ keys }) {
  return (
    <span className="ds-keys">
      {keys.match(/Alt esquerdo|Num [0-9–]+|\S+/g).map((part, i) => {
        const Icon = arrows[part];
        return (
          <Fragment key={i}>
            {part === '→' ? (
              <ArrowRight size={18} aria-label="depois" />
            ) : ['+', '/'].includes(part) ? (
              part
            ) : (
              <kbd>{Icon ? <Icon size={18} aria-label={part} /> : part}</kbd>
            )}
          </Fragment>
        );
      })}
    </span>
  );
}
export function Navigation() {
  return (
    <footer>
      {navigation.map(([keys, text]) => (
        <div key={keys} title={text}>
          <Keys keys={keys} />
          {text}
        </div>
      ))}
    </footer>
  );
}
export function Help({ dismiss }) {
  return createPortal(
    <PanelDialog
      wide
      icon={Keyboard}
      title="Atalhos de teclado"
      description="Use Alt esquerdo. No Ubuntu, prefira Ctrl + Alt + B para copiar a descrição. Pressione Alt + D, solte Alt e use o teclado numérico em até 2 s. Se o navegador abrir a barra de endereços, use F2 no lugar de Alt + D. Esc cancela. Atalhos vinculados também executam o fluxo. A cópia resolve variáveis. Tab percorre nome, descrição, CNPJ e ticket."
      onDismiss={dismiss}
    >
      {(close) => (
        <>
          <div className="ds-help">
            {Object.entries(commands).map(([title, list]) => (
              <section key={title}>
                <h3>{title}</h3>
                {list.map(([keys, text]) => (
                  <article key={keys} title={text}>
                    <Keys keys={keys} />
                    <p>{text}</p>
                  </article>
                ))}
              </section>
            ))}
          </div>
          <div className="dh-actions">
            <button
              type="button"
              className="dh-btn dh-primary"
              data-initial
              onKeyDown={(e) => {
                if (e.ctrlKey && e.key === 'Enter') e.preventDefault();
              }}
              onClick={close}
            >
              Entendido
            </button>
          </div>
        </>
      )}
    </PanelDialog>,
    document.body,
  );
}
