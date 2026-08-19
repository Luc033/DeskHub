import React from "react";
import {
  Columns3,
  Maximize2,
  Minimize2,
  Search,
  SlidersHorizontal,
} from "lucide-react";

export default function AnalysisToolbar({
  search,
  onSearchChange,
  onOpenColumns,
  visibleColumnsCount = 0,
  totalColumnsCount = 0,
  isFullscreen = false,
  onToggleFullscreen,
  disabled = false,
}) {
  return (
    <div
      className="
        flex flex-col gap-3
        border-b border-slate-200
        bg-white
        px-3 py-3
        sm:flex-row
        sm:items-center
        sm:justify-between
        dark:border-slate-700
        dark:bg-slate-900
      "
    >
      {/* =====================================================
          BUSCA
      ===================================================== */}

      <div className="relative min-w-0 flex-1 sm:max-w-md">
        <Search
          className="
            pointer-events-none
            absolute left-3 top-1/2
            h-4 w-4
            -translate-y-1/2
            text-slate-400
          "
        />

        <input
          type="search"
          value={search}
          onChange={(event) =>
            onSearchChange?.(event.target.value)
          }
          disabled={disabled}
          placeholder="Buscar nos resultados..."
          className="
            h-10 w-full
            rounded-lg
            border border-slate-300
            bg-slate-50
            pl-9 pr-3
            text-xs
            text-slate-700
            outline-none
            transition
            placeholder:text-slate-400
            focus:border-[#175676]
            focus:bg-white
            focus:ring-2
            focus:ring-[#175676]/15
            disabled:cursor-not-allowed
            disabled:opacity-50
            dark:border-slate-700
            dark:bg-slate-800
            dark:text-slate-200
            dark:placeholder:text-slate-500
            dark:focus:border-[#F2C94C]
            dark:focus:bg-slate-900
            dark:focus:ring-[#F2C94C]/15
          "
        />
      </div>

      {/* =====================================================
          AÇÕES
      ===================================================== */}

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenColumns}
          disabled={disabled}
          className="
            inline-flex h-10
            items-center justify-center
            gap-2
            rounded-lg
            border border-slate-300
            bg-white
            px-3
            text-xs font-bold
            text-slate-600
            transition-all
            hover:border-slate-400
            hover:bg-slate-50
            disabled:cursor-not-allowed
            disabled:opacity-50
            dark:border-slate-700
            dark:bg-slate-900
            dark:text-slate-300
            dark:hover:border-slate-600
            dark:hover:bg-slate-800
          "
        >
          <Columns3 className="h-4 w-4" />

          <span>Colunas</span>

          {totalColumnsCount > 0 && (
            <span
              className="
                rounded-full
                bg-slate-100
                px-1.5 py-0.5
                text-[9px] font-black
                text-slate-500
                dark:bg-slate-800
                dark:text-slate-400
              "
            >
              {visibleColumnsCount}/{totalColumnsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          disabled
          title="Opções de visualização serão adicionadas em uma próxima etapa"
          className="
            hidden h-10 w-10
            items-center justify-center
            rounded-lg
            border border-slate-300
            bg-white
            text-slate-400
            opacity-50
            sm:inline-flex
            dark:border-slate-700
            dark:bg-slate-900
            dark:text-slate-500
          "
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          disabled={disabled}
          title={
            isFullscreen
              ? "Sair da tela cheia"
              : "Abrir resultado em tela cheia"
          }
          aria-label={
            isFullscreen
              ? "Sair da tela cheia"
              : "Abrir resultado em tela cheia"
          }
          className="
            inline-flex h-10 w-10
            items-center justify-center
            rounded-lg
            border border-slate-300
            bg-white
            text-slate-600
            transition-all
            hover:border-[#175676]/50
            hover:bg-[#175676]/5
            hover:text-[#175676]
            disabled:cursor-not-allowed
            disabled:opacity-50
            dark:border-slate-700
            dark:bg-slate-900
            dark:text-slate-300
            dark:hover:border-[#F2C94C]/50
            dark:hover:bg-[#F2C94C]/5
            dark:hover:text-[#F2C94C]
          "
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
}
