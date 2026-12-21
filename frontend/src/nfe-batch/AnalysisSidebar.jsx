import { LoadingIndicator } from '../shared/components/LoadingIndicator';
import React from "react";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Settings2,
} from "lucide-react";

export default function AnalysisSidebar({
  collapsed,
  onToggleCollapse,
  children,
  includeCancelled,
  onIncludeCancelledChange,
  onExecute,
  isAnalyzing = false,
  executeDisabled = false,
}) {
  return (
    <aside
      className={`
        hidden xl:flex
        h-full min-h-0
        shrink-0
        flex-col
        overflow-hidden
        rounded-2xl
        border border-slate-200 dark:border-slate-700
        bg-white dark:bg-slate-900
        shadow-sm
        transition-[width] duration-300 ease-out
        ${collapsed ? "w-[52px]" : "w-[320px] 2xl:w-[336px]"}
      `}
    >
      {/* =====================================================
          CABEÇALHO
      ===================================================== */}

      <div
        className={`
          flex h-[58px] shrink-0 items-center
          border-b border-slate-200 dark:border-slate-700
          ${collapsed ? "justify-center px-2" : "justify-between px-4"}
        `}
      >
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="
                flex h-8 w-8 shrink-0 items-center justify-center
                rounded-lg
                bg-[#175676]/10 dark:bg-[#F2C94C]/10
              "
            >
              <Settings2 className="h-4 w-4 text-[#175676] dark:text-[#F2C94C]" />
            </div>

            <div className="min-w-0">
              <h2 className="truncate text-sm font-black text-slate-800 dark:text-slate-100">
                Configurações da análise
              </h2>

              <p className="truncate text-[10px] text-slate-400 dark:text-slate-500">
                Ajuste arquivos, grupos, métricas e filtros
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={
            collapsed
              ? "Expandir configurações"
              : "Recolher configurações"
          }
          title={
            collapsed
              ? "Expandir configurações"
              : "Recolher configurações"
          }
          className="
            flex h-8 w-8 shrink-0 items-center justify-center
            rounded-lg
            text-slate-500 dark:text-slate-400
            transition-colors
            hover:bg-slate-100 hover:text-slate-800
            dark:hover:bg-slate-800 dark:hover:text-white
          "
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* =====================================================
          SIDEBAR RECOLHIDA
      ===================================================== */}

      {collapsed ? (
        <div className="flex min-h-0 flex-1 flex-col items-center py-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Abrir configurações"
            className="
              flex h-9 w-9 items-center justify-center
              rounded-lg
              text-slate-400
              transition-all
              hover:bg-[#175676]/10 hover:text-[#175676]
              dark:hover:bg-[#F2C94C]/10 dark:hover:text-[#F2C94C]
            "
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <div className="mt-auto pb-2">
            <button
              type="button"
              onClick={onExecute}
              disabled={executeDisabled || isAnalyzing}
              title="Executar análise"
              className="
                flex h-9 w-9 items-center justify-center
                rounded-lg
                bg-[#175676]
                text-white
                transition-all
                hover:opacity-90
                disabled:cursor-not-allowed
                disabled:opacity-40
                dark:bg-[#F2C94C]
                dark:text-slate-900
              "
            >
              {isAnalyzing ? (
                <LoadingIndicator size="sm" tone="inherit" label="Processando NF-e" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* =================================================
              CONTEÚDO ROLÁVEL
          ================================================= */}

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain custom-scrollbar">
            {children}
          </div>

          {/* =================================================
              FOOTER FIXO
          ================================================= */}

          <div
            className="
              shrink-0
              border-t border-slate-200 dark:border-slate-700
              bg-white dark:bg-slate-900
              px-4 py-4
            "
          >
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={includeCancelled}
                onChange={(event) =>
                  onIncludeCancelledChange(event.target.checked)
                }
                className="
                  mt-0.5 h-4 w-4
                  shrink-0
                  accent-[#175676]
                "
              />

              <div className="min-w-0">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Incluir NF-es canceladas
                </span>

                <span className="mt-1 block text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
                  Por padrão, notas canceladas não participam dos cálculos.
                </span>
              </div>
            </label>

            <button
              type="button"
              onClick={onExecute}
              disabled={executeDisabled || isAnalyzing}
              className="
                mt-4
                flex w-full items-center justify-center gap-2
                rounded-xl
                bg-[#175676]
                px-4 py-3
                text-sm font-black
                text-white
                shadow-sm
                transition-all
                hover:opacity-90
                active:scale-[0.99]
                disabled:cursor-not-allowed
                disabled:opacity-50
                dark:bg-[#F2C94C]
                dark:text-slate-900
              "
            >
              {isAnalyzing ? (
                <>
                  <LoadingIndicator size="sm" tone="inherit" label="Processando NF-e" />
                  Processando...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Executar análise
                </>
              )}
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
