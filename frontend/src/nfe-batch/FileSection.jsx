import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  FileArchive,
  FileCheck2,
  UploadCloud,
  X,
} from "lucide-react";

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 KB";
  }

  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );

  const value = bytes / 1024 ** index;

  return `${value.toLocaleString("pt-BR", {
    maximumFractionDigits: index === 0 ? 0 : 2,
  })} ${units[index]}`;
}

export default function FileSection({
  file,
  inspected = false,
  onSelectFile,
  onRemoveFile,
  onInspect,
  isInspecting = false,
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleInputChange(event) {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      onSelectFile?.(selectedFile);
    }

    /*
     * Permite selecionar novamente o mesmo arquivo depois
     * de removê-lo ou após uma tentativa com erro.
     */
    event.target.value = "";
  }

  function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();

    setIsDragging(false);

    const selectedFile =
      event.dataTransfer.files?.[0];

    if (selectedFile) {
      onSelectFile?.(selectedFile);
    }
  }

  function handleRemove() {
    if (inputRef.current) {
      inputRef.current.value = "";
    }

    onRemoveFile?.();
  }

  return (
    <div className="space-y-3">
      {/* =====================================================
          DROPZONE
      ===================================================== */}

      <div
        onDragEnter={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          event.stopPropagation();

          if (
            event.currentTarget.contains(
              event.relatedTarget,
            )
          ) {
            return;
          }

          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={`
          relative
          rounded-xl
          border border-dashed
          px-4 py-5
          text-center
          transition-all duration-200
          ${
            isDragging
              ? "border-[#175676] bg-[#175676]/5 ring-2 ring-[#175676]/10 dark:border-[#F2C94C] dark:bg-[#F2C94C]/5 dark:ring-[#F2C94C]/10"
              : "border-slate-300 bg-slate-50/60 hover:border-[#175676]/60 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-[#F2C94C]/60"
          }
        `}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".zip,application/zip"
          onChange={handleInputChange}
          className="hidden"
        />

        <div
          className={`
            mx-auto
            flex h-11 w-11
            items-center justify-center
            rounded-xl
            transition-all duration-200
            ${
              isDragging
                ? "scale-105 bg-[#175676]/10 text-[#175676] dark:bg-[#F2C94C]/10 dark:text-[#F2C94C]"
                : "bg-white text-[#175676] shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:text-[#F2C94C] dark:ring-slate-700"
            }
          `}
        >
          <UploadCloud className="h-5 w-5" />
        </div>

        <p className="mt-3 text-xs font-bold text-slate-700 dark:text-slate-200">
          {isDragging
            ? "Solte o arquivo aqui"
            : "Arraste um ZIP com XMLs"}
        </p>

        <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">
          ou
        </p>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="
            mt-2
            inline-flex items-center justify-center
            rounded-lg
            border border-[#175676]/30
            bg-white
            px-3 py-2
            text-xs font-bold
            text-[#175676]
            transition-all
            hover:border-[#175676]
            hover:bg-[#175676]/5
            dark:border-[#F2C94C]/30
            dark:bg-slate-900
            dark:text-[#F2C94C]
            dark:hover:border-[#F2C94C]
            dark:hover:bg-[#F2C94C]/5
          "
        >
          Selecionar arquivo
        </button>

        <p className="mt-3 text-[9px] leading-relaxed text-slate-400 dark:text-slate-500">
          O processamento atual aceita um arquivo ZIP por análise.
        </p>
      </div>

      {/* =====================================================
          ARQUIVO CARREGADO
      ===================================================== */}

      {file && (
        <div
          className="
            overflow-hidden
            rounded-xl
            border border-slate-200
            bg-white
            dark:border-slate-700
            dark:bg-slate-900
            animate-in fade-in slide-in-from-top-2 duration-200
          "
        >
          <div className="flex items-center gap-3 p-3">
            <div
              className="
                flex h-9 w-9 shrink-0 items-center justify-center
                rounded-lg
                bg-[#175676]/10
                text-[#175676]
                dark:bg-[#F2C94C]/10
                dark:text-[#F2C94C]
              "
            >
              <FileArchive className="h-4 w-4" />
            </div>

            <div className="min-w-0 flex-1">
              <p
                title={file.name}
                className="truncate text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {file.name}
              </p>

              <div className="mt-1 flex items-center gap-2">
                <span className="text-[10px] text-slate-400 dark:text-slate-500">
                  {formatFileSize(file.size)}
                </span>

                {inspected && (
                  <span
                    className="
                      inline-flex items-center gap-1
                      rounded-full
                      bg-emerald-50
                      px-1.5 py-0.5
                      text-[9px] font-bold
                      text-emerald-700
                      dark:bg-emerald-900/20
                      dark:text-emerald-400
                    "
                  >
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    Inspecionado
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleRemove}
              disabled={isInspecting}
              title="Remover arquivo"
              aria-label="Remover arquivo"
              className="
                flex h-8 w-8 shrink-0 items-center justify-center
                rounded-lg
                text-slate-400
                transition-colors
                hover:bg-red-50
                hover:text-red-600
                disabled:cursor-not-allowed
                disabled:opacity-40
                dark:hover:bg-red-900/20
                dark:hover:text-red-400
              "
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!inspected && (
            <div className="border-t border-slate-100 p-3 dark:border-slate-800">
              <button
                type="button"
                onClick={onInspect}
                disabled={isInspecting}
                className="
                  flex w-full items-center justify-center gap-2
                  rounded-lg
                  bg-slate-100
                  px-3 py-2
                  text-xs font-bold
                  text-slate-700
                  transition-all
                  hover:bg-slate-200
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                  dark:bg-slate-800
                  dark:text-slate-200
                  dark:hover:bg-slate-700
                "
              >
                {isInspecting ? (
                  <>
                    <LoadingIndicator size="xs" tone="inherit" label="Processando NF-e" />
                    Inspecionando...
                  </>
                ) : (
                  <>
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Inspecionar ZIP
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* =====================================================
          ESTADO SEM ARQUIVO
      ===================================================== */}

      {!file && (
        <div className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/40">
          <FileArchive className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />

          <p className="text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
            Nenhum arquivo selecionado. As demais configurações poderão ser
            ajustadas após a inspeção do ZIP.
          </p>
        </div>
      )}
    </div>
  );
}
