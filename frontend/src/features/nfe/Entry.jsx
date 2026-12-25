import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardPaste,
  CloudUpload,
  Code,
  FileText,
  Files,
  Info,
  LoaderCircle,
  Search,
  Trash2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import './entry.css';

export function EntryHeader({ batch = false, busy, back, change }) {
  return (
    <>
      <header>
        <button type="button" aria-label="Voltar" title="Voltar" disabled={busy} onClick={back}>
          <ArrowLeft />
        </button>
        <div>
          <h1>
            <FileText aria-hidden="true" />
            Leitor de documentos fiscais
          </h1>
          <p>Importe, consulte e analise informações de documentos fiscais XML.</p>
        </div>
      </header>
      <nav aria-label="Modalidade de análise">
        {['Leitura individual', 'Análise em lote'].map((label, i) => {
          const Icon = i ? Files : FileText;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={batch === !!i}
              disabled={busy}
              onClick={() => change(i ? 'batch' : 'menu')}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </nav>
    </>
  );
}
function Heading({ icon, title, children }) {
  const Icon = icon;
  return (
    <div className="fe-heading">
      <span>
        <Icon aria-hidden="true" />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </div>
  );
}
export function Feedback({ message }) {
  return message ? (
    <p className="fe-alert" role="alert">
      <AlertCircle aria-hidden="true" />
      {message}
    </p>
  ) : null;
}
export function DropZone({ batch = false, busy, processing = busy, onFiles, error }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [name, setName] = useState('');
  function submit(files) {
    if (!files.length || busy) return;
    setName(files.length === 1 ? files[0].name : files.length + ' arquivos');
    onFiles(Array.from(files));
  }
  const drop = (
    <div
      className={'fe-drop' + (drag ? ' fe-drag' : '')}
      onDragOver={(e) => {
        e.preventDefault();
        if (!busy) setDrag(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        submit(e.dataTransfer.files);
      }}
    >
      {batch ? (
        <Heading icon={Files} title="Importar documentos XML">
          {drag
            ? 'Solte os arquivos para iniciar a importação'
            : 'Arraste múltiplos arquivos ou selecione os documentos que deseja analisar.'}
          <small>Até 2.000 arquivos .xml ou um único .zip</small>
        </Heading>
      ) : (
        <>
          <span className="fe-cloud">
            {processing ? <LoaderCircle className="fe-spin" /> : <CloudUpload />}
          </span>
          <div role="status">
            <strong>
              {processing
                ? 'Processando XML…'
                : drag
                  ? 'Solte o arquivo para iniciar a importação'
                  : 'Arraste e solte seu arquivo XML aqui'}
            </strong>
            <p>{processing ? name : 'ou selecione um arquivo no seu computador'}</p>
          </div>
        </>
      )}
      <input
        hidden
        ref={input}
        type="file"
        multiple={batch}
        disabled={busy}
        accept={batch ? '.zip,.xml' : '.xml'}
        onChange={(e) => {
          submit(e.target.files);
          e.target.value = '';
        }}
      />
      <button type="button" className="fe-primary" disabled={busy} onClick={() => input.current.click()}>
        {batch ? 'Selecionar arquivos' : 'Selecionar arquivo'}
      </button>
      {!batch && <small>Formato aceito: .xml</small>}
    </div>
  );
  return (
    <section className={'fe-card ' + (batch ? 'fe-batch' : 'fe-upload')} aria-busy={busy}>
      {!batch && (
        <Heading icon={Upload} title="Importar arquivo XML">
          Selecione um documento fiscal para análise.
        </Heading>
      )}
      {drop}
      <Feedback message={error} />
      {!batch && (
        <p className="fe-note">
          <Info />
          Importe o XML para visualizar os dados e realizar a análise fiscal do documento.
        </p>
      )}
    </section>
  );
}
export function Individual({
  text,
  setText,
  access,
  setAccess,
  decode,
  analyze,
  upload,
  processing,
  error,
  clear,
}) {
  const area = useRef(null);
  const [pasteError, setPasteError] = useState('');
  const [reading, setReading] = useState(false);
  const busy = !!processing || reading;
  const length = access.length;
  function update(value) {
    clear();
    setPasteError('');
    setText(value);
  }
  async function paste() {
    const target = area.current;
    setReading(true);
    try {
      const value = await navigator.clipboard.readText();
      if (value)
        update(
          target.value.slice(0, target.selectionStart) + value + target.value.slice(target.selectionEnd),
        );
      else setPasteError('A área de transferência está vazia.');
    } catch {
      setPasteError('Não foi possível acessar a área de transferência. Cole o XML diretamente no campo.');
    } finally {
      setReading(false);
      target.focus();
    }
  }
  return (
    <div className="fe-grid">
      <DropZone busy={busy} processing={processing === 'file'} onFiles={upload} error={error?.file} />
      <section className="fe-card">
        <Heading icon={Code} title="Colar conteúdo XML">
          Realize a análise a partir do conteúdo original do documento.
        </Heading>
        <textarea
          aria-label="Conteúdo XML"
          ref={area}
          placeholder="Cole o conteúdo do XML aqui..."
          value={text}
          readOnly={busy}
          aria-invalid={!!error?.text}
          onChange={(e) => update(e.target.value)}
        />
        <Feedback message={pasteError || error?.text} />
        <div className="fe-actions">
          <button disabled={busy} onClick={paste}>
            <ClipboardPaste />
            Colar
          </button>
          {!!text && (
            <button
              disabled={busy}
              onClick={() => {
                update('');
                area.current.focus();
              }}
            >
              <Trash2 />
              Limpar
            </button>
          )}
          <button className="fe-primary" disabled={busy || !text.trim()} onClick={analyze}>
            {processing === 'text' && <LoaderCircle className="fe-spin" />}
            <span role="status">{processing === 'text' ? 'Analisando…' : 'Analisar XML'}</span>
          </button>
        </div>
      </section>
      <form
        className="fe-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && length) decode();
        }}
      >
        <Heading icon={Search} title="Chave de acesso">
          Decodifique as informações contidas na chave do documento fiscal.
        </Heading>
        <div>
          <input
            type="text"
            inputMode="numeric"
            aria-label="Chave de acesso"
            aria-describedby="fe-count"
            aria-invalid={!!error?.key || length > 44}
            autoComplete="off"
            spellCheck={false}
            placeholder="Informe os 44 dígitos da chave de acesso"
            value={access}
            onChange={(e) => {
              clear();
              setAccess(e.target.value.replace(/[\s./-]/g, '').toUpperCase());
            }}
          />
          <div className="fe-track">
            <span style={{ width: Math.min(100, (length / 44) * 100) + '%' }} />
          </div>
        </div>
        <div className="fe-actions">
          <small id="fe-count" role="status">
            {length}/44 {/\D/.test(access) ? 'caracteres' : 'dígitos'}
            {length === 44 && ' · Comprimento atingido'}
          </small>
          <button type="submit" disabled={busy || !length}>
            Decodificar chave
            <ArrowRight />
          </button>
        </div>
        <Feedback
          message={length > 44 ? 'A chave ultrapassou 44 caracteres. Confira o conteúdo colado.' : error?.key}
        />
      </form>
    </div>
  );
}
