import React, { useMemo, useState } from "react";
import {
  Check,
  Columns3,
  RotateCcw,
  Search,
  X,
} from "lucide-react";

export default function ColumnSelector({
  open,
  columns = [],
  visibleColumns = [],
  defaultVisibleColumns = [],
  onChange,
  onClose,
}) {
  const [search, setSearch] = useState("");

  const visibleSet = useMemo(
    () => new Set(visibleColumns),
    [visibleColumns],
  );

  const filteredColumns = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return columns;
    }

    return columns.filter((column) => {
      const label = String(
        column.label || column.id || "",
      ).toLowerCase();

      const id = String(
        column.id || "",
      ).toLowerCase();

      return (
        label.includes(term) ||
        id.includes(term)
      );
    });
  }, [columns, search]);

  if (!open) {
    return null;
  }

  function toggleColumn(columnId) {
    if (visibleSet.has(columnId)) {
      /*
       * Evita deixar a tabela sem nenhuma coluna visível.
       */
      if (visibleColumns.length <= 1) {
        return;
      }

      onChange?.(
        visibleColumns.filter(
          (id) => id !== columnId,
        ),
      );

      return;
    }

    const nextVisible = columns
      .map((column) => column.id)
      .filter(
        (id) =>
          visibleSet.has(id) ||
          id === columnId,
      );

    onChange?.(nextVisible);
  }

  function showAll() {
    onChange?.(
      columns.map(
        (column) => column.id,
      ),
    );
  }

  function restoreDefault() {
    const available = new Set(
      columns.map(
        (column) => column.id,
      ),
    );

    const restored =
      defaultVisibleColumns.filter(
        (id) => available.has(id),
      );

    /*
     * Se não houver configuração padrão válida,
     * mantém todas as colunas disponíveis.
     */
    onChange?.(
      restored.length > 0
        ? restored
        : columns.map(
            (column) => column.id,
          ),
    );
  }

  return (
    <>
      {/* =====================================================
          OVERLAY
      ===================================================== */}

      <button
        type="button"
        aria-label="Fechar seletor de colunas"
        onClick={onClose}
        className="
          fixed inset-0
          z-[70]
          cursor-default
          bg-slate-950/20
          backdrop-blur-[1px]
          animate-in fade-in duration-150
        "
      />

      {/* =====================================================
          PAINEL
      ===================================================== */}

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Selecionar colunas visíveis"
        className="
          fixed
          right-4 top-4
          z-[80]
          flex
          h-[min(680px,calc(100dvh-2rem))]
          w-[min(380px,calc(100vw-2rem))]
          flex-col
          overflow-hidden
          rounded-2xl
          border border-slate-200
          bg-white
          shadow-2xl
          animate-in
          fade-in
          slide-in-from-right-4
          duration-200
          dark:border-slate-700
          dark:bg-slate-900
        "
      >
        {/* =================================================
            HEADER
        ================================================= */}

        <div
          className="
            flex shrink-0
            items-center justify-between
            gap-3
            border-b border-slate-200
            px-4 py-4
            dark:border-slate-700
          "
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="
                flex h-9 w-9 shrink-0
                items-center justify-center
                rounded-lg
                bg-[#175676]/10
                text-[#175676]
                dark:bg-[#F2C94C]/10
                dark:text-[#F2C94C]
              "
            >
              <Columns3 className="h-4 w-4" />
            </div>

            <div className="min-w-0">
              <h3 className="truncate text-sm font-black text-slate-800 dark:text-slate-100">
                Colunas visíveis
              </h3>

              <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                {visibleColumns.length} de{" "}
                {columns.length} selecionadas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Fechar"
            aria-label="Fechar"
            className="
              flex h-8 w-8 shrink-0
              items-center justify-center
              rounded-lg
              text-slate-400
              transition-colors
              hover:bg-slate-100
              hover:text-slate-700
              dark:hover:bg-slate-800
              dark:hover:text-slate-200
            "
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* =================================================
            BUSCA
        ================================================= */}

        <div
          className="
            shrink-0
            border-b border-slate-200
            px-4 py-3
            dark:border-slate-700
          "
        >
          <div className="relative">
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
                setSearch(
                  event.target.value,
                )
              }
              placeholder="Buscar coluna..."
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
        </div>

        {/* =================================================
            LISTA
        ================================================= */}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain custom-scrollbar">
          {filteredColumns.length > 0 ? (
            <div className="p-2">
              {filteredColumns.map(
                (column) => {
                  const checked =
                    visibleSet.has(
                      column.id,
                    );

                  const isLastVisible =
                    checked &&
                    visibleColumns.length <= 1;

                  return (
                    <button
                      key={column.id}
                      type="button"
                      onClick={() =>
                        toggleColumn(
                          column.id,
                        )
                      }
                      disabled={
                        isLastVisible
                      }
                      className="
                        flex w-full
                        items-center gap-3
                        rounded-lg
                        px-3 py-2.5
                        text-left
                        transition-colors
                        hover:bg-slate-50
                        disabled:cursor-not-allowed
                        disabled:opacity-60
                        dark:hover:bg-slate-800
                      "
                    >
                      <span
                        className={`
                          flex h-5 w-5 shrink-0
                          items-center justify-center
                          rounded-md
                          border
                          transition-all
                          ${
                            checked
                              ? "border-[#175676] bg-[#175676] text-white dark:border-[#F2C94C] dark:bg-[#F2C94C] dark:text-slate-900"
                              : "border-slate-300 bg-white text-transparent dark:border-slate-600 dark:bg-slate-900"
                          }
                        `}
                      >
                        <Check className="h-3 w-3" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-slate-700 dark:text-slate-200">
                          {column.label ||
                            column.id}
                        </p>

                        {column.label &&
                          column.label !==
                            column.id && (
                            <p className="mt-0.5 truncate font-mono text-[9px] text-slate-400 dark:text-slate-500">
                              {column.id}
                            </p>
                          )}
                      </div>

                      {column.type && (
                        <span
                          className="
                            shrink-0
                            rounded-full
                            bg-slate-100
                            px-1.5 py-0.5
                            text-[8px] font-bold
                            uppercase
                            text-slate-400
                            dark:bg-slate-800
                            dark:text-slate-500
                          "
                        >
                          {column.type}
                        </span>
                      )}
                    </button>
                  );
                },
              )}
            </div>
          ) : (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center px-6 text-center">
              <Search className="h-6 w-6 text-slate-300 dark:text-slate-600" />

              <p className="mt-3 text-xs font-bold text-slate-500 dark:text-slate-400">
                Nenhuma coluna encontrada
              </p>

              <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500">
                Tente pesquisar por outro nome.
              </p>
            </div>
          )}
        </div>

        {/* =================================================
            FOOTER
        ================================================= */}

        <div
          className="
            flex shrink-0
            items-center justify-between
            gap-2
            border-t border-slate-200
            bg-slate-50/80
            px-4 py-3
            dark:border-slate-700
            dark:bg-slate-800/40
          "
        >
          <button
            type="button"
            onClick={restoreDefault}
            className="
              inline-flex h-9
              items-center justify-center
              gap-2
              rounded-lg
              px-3
              text-xs font-bold
              text-slate-500
              transition-colors
              hover:bg-white
              hover:text-slate-700
              dark:text-slate-400
              dark:hover:bg-slate-800
              dark:hover:text-slate-200
            "
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restaurar
          </button>

          <button
            type="button"
            onClick={showAll}
            disabled={
              visibleColumns.length ===
              columns.length
            }
            className="
              inline-flex h-9
              items-center justify-center
              rounded-lg
              bg-[#175676]
              px-3
              text-xs font-bold
              text-white
              transition-all
              hover:opacity-90
              disabled:cursor-not-allowed
              disabled:opacity-40
              dark:bg-[#F2C94C]
              dark:text-slate-900
            "
          >
            Mostrar todas
          </button>
        </div>
      </div>
    </>
  );
}
