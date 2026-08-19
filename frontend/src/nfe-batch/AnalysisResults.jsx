import React, {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  FileArchive,
  Loader2,
  PanelLeftOpen,
  Play,
  Table2,
} from "lucide-react";

import AnalysisSummary from "./AnalysisSummary";
import AnalysisToolbar from "./AnalysisToolbar";
import ColumnSelector from "./ColumnSelector";
import AnalysisTable from "./AnalysisTable";

// ==========================================================
// UTILITÁRIOS
// ==========================================================

function normalizeSearchValue(value) {
  if (
    value === null ||
    value === undefined
  ) {
    return "";
  }

  if (Array.isArray(value)) {
    return value
      .map(normalizeSearchValue)
      .join(" ");
  }

  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return String(value);
}

function getDefaultVisibleColumns(columns) {
  if (!Array.isArray(columns)) {
    return [];
  }

  /*
   * Por enquanto, todas as colunas retornadas pela análise
   * ficam visíveis por padrão.
   *
   * Em uma etapa futura podemos criar presets específicos
   * conforme o escopo ou a quantidade de campos.
   */
  return columns.map(
    (column) => column.id,
  );
}

// ==========================================================
// COMPONENTE
// ==========================================================

export default function AnalysisResults({
  inspectionSummary,
  analysis,
  isAnalyzing = false,
  hasFile = false,
  hasInspection = false,
  onExecute,
  sidebarCollapsed = false,
  onOpenSidebar,
}) {
  const columns =
    analysis?.columns || [];

  const rows =
    analysis?.rows || [];

  const [search, setSearch] =
    useState("");

  const [
    columnSelectorOpen,
    setColumnSelectorOpen,
  ] = useState(false);

  const [
    visibleColumns,
    setVisibleColumns,
  ] = useState([]);

  const [
    isFullscreen,
    setIsFullscreen,
  ] = useState(false);

  // ========================================================
  // COLUNAS
  // ========================================================

  const defaultVisibleColumns =
    useMemo(
      () =>
        getDefaultVisibleColumns(
          columns,
        ),
      [columns],
    );

  useEffect(() => {
    if (columns.length === 0) {
      setVisibleColumns([]);
      return;
    }

    setVisibleColumns(
      (current) => {
        const available =
          new Set(
            columns.map(
              (column) =>
                column.id,
            ),
          );

        const stillValid =
          current.filter(
            (id) =>
              available.has(id),
          );

        /*
         * Se ainda não havia configuração de colunas,
         * ou nenhuma das antigas existe mais,
         * usamos o padrão da análise nova.
         */
        if (
          stillValid.length === 0
        ) {
          return getDefaultVisibleColumns(
            columns,
          );
        }

        /*
         * Novas colunas retornadas pela API entram
         * automaticamente na primeira atualização.
         */
        const currentSet =
          new Set(stillValid);

        const missing =
          columns
            .map(
              (column) =>
                column.id,
            )
            .filter(
              (id) =>
                !currentSet.has(
                  id,
                ),
            );

        return [
          ...stillValid,
          ...missing,
        ];
      },
    );
  }, [columns]);

  // ========================================================
  // BUSCA LOCAL
  // ========================================================

  const filteredRows =
    useMemo(() => {
      const term =
        search
          .trim()
          .toLocaleLowerCase(
            "pt-BR",
          );

      if (!term) {
        return rows;
      }

      return rows.filter(
        (row) =>
          columns.some(
            (column) => {
              const value =
                normalizeSearchValue(
                  row?.[
                    column.id
                  ],
                )
                  .toLocaleLowerCase(
                    "pt-BR",
                  );

              return value.includes(
                term,
              );
            },
          ),
      );
    }, [
      rows,
      columns,
      search,
    ]);

  // ========================================================
  // FULLSCREEN
  // ========================================================

  useEffect(() => {
    if (!isFullscreen) {
      return undefined;
    }

    function handleKeyDown(
      event,
    ) {
      if (
        event.key === "Escape"
      ) {
        setIsFullscreen(
          false,
        );
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (!isFullscreen) {
      return undefined;
    }

    const previous =
      document.body.style
        .overflow;

    document.body.style.overflow =
      "hidden";

    return () => {
      document.body.style.overflow =
        previous;
    };
  }, [isFullscreen]);

  // ========================================================
  // ESTADOS
  // ========================================================

  const hasAnalysis =
    Boolean(analysis);

  const searchActive =
    search.trim().length > 0;

  // ========================================================
  // CONTEÚDO PRINCIPAL
  // ========================================================

  const content = (
    <section
      className={`
        flex min-h-0 min-w-0
        flex-1 flex-col
        overflow-hidden
        rounded-2xl
        border border-slate-200
        bg-white
        shadow-sm
        dark:border-slate-700
        dark:bg-slate-900
        ${
          isFullscreen
            ? "h-full rounded-none border-0 shadow-none"
            : "h-full"
        }
      `}
    >
      {/* =====================================================
          HEADER
      ===================================================== */}

      <div
        className="
          flex shrink-0
          items-center justify-between
          gap-3
          border-b border-slate-200
          px-4 py-3.5
          dark:border-slate-700
        "
      >
        <div className="flex min-w-0 items-center gap-3">
          {sidebarCollapsed &&
            !isFullscreen && (
              <button
                type="button"
                onClick={
                  onOpenSidebar
                }
                title="Abrir configurações"
                className="
                  hidden h-8 w-8
                  shrink-0
                  items-center justify-center
                  rounded-lg
                  text-slate-400
                  transition-colors
                  hover:bg-slate-100
                  hover:text-slate-700
                  xl:flex
                  dark:hover:bg-slate-800
                  dark:hover:text-slate-200
                "
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

          <div
            className="
              flex h-9 w-9
              shrink-0
              items-center justify-center
              rounded-lg
              bg-[#175676]/10
              text-[#175676]
              dark:bg-[#F2C94C]/10
              dark:text-[#F2C94C]
            "
          >
            <Table2 className="h-4 w-4" />
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-black text-slate-800 dark:text-slate-100">
              Resultado da análise
            </h2>

            <p className="mt-0.5 truncate text-[10px] text-slate-400 dark:text-slate-500">
              {hasAnalysis
                ? `${filteredRows.length.toLocaleString(
                    "pt-BR",
                  )} de ${rows.length.toLocaleString(
                    "pt-BR",
                  )} linha(s) exibida(s)`
                : "Configure e execute a análise para visualizar os dados"}
            </p>
          </div>
        </div>

        {hasAnalysis && (
          <span
            className="
              shrink-0
              rounded-full
              bg-emerald-50
              px-2.5 py-1
              text-[9px] font-black
              uppercase
              tracking-wide
              text-emerald-700
              dark:bg-emerald-900/20
              dark:text-emerald-400
            "
          >
            Concluída
          </span>
        )}
      </div>

      {/* =====================================================
          RESULTADO
      ===================================================== */}

      {hasAnalysis ? (
        <>
          {/* KPIs */}

          <div
            className="
              shrink-0
              border-b border-slate-200
              bg-slate-50/50
              p-3
              dark:border-slate-700
              dark:bg-slate-800/20
            "
          >
            <AnalysisSummary
              summary={
                inspectionSummary
              }
            />
          </div>

          {/* TOOLBAR */}

          <AnalysisToolbar
            search={search}
            onSearchChange={
              setSearch
            }
            onOpenColumns={() =>
              setColumnSelectorOpen(
                true,
              )
            }
            visibleColumnsCount={
              visibleColumns.length
            }
            totalColumnsCount={
              columns.length
            }
            isFullscreen={
              isFullscreen
            }
            onToggleFullscreen={() =>
              setIsFullscreen(
                (current) =>
                  !current,
              )
            }
          />

          {/* TABLE */}

          <AnalysisTable
            columns={columns}
            rows={filteredRows}
            visibleColumns={
              visibleColumns
            }
            searchActive={
              searchActive
            }
            minHeight={
              isFullscreen
                ? 480
                : 360
            }
          />
        </>
      ) : isAnalyzing ? (
        /* =================================================
            LOADING
        ================================================= */

        <div
          className="
            flex min-h-0
            flex-1
            items-center justify-center
            p-8
          "
        >
          <div className="max-w-sm text-center">
            <div
              className="
                mx-auto
                flex h-14 w-14
                items-center justify-center
                rounded-2xl
                bg-[#175676]/10
                text-[#175676]
                dark:bg-[#F2C94C]/10
                dark:text-[#F2C94C]
              "
            >
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>

            <h3 className="mt-4 text-sm font-black text-slate-700 dark:text-slate-200">
              Processando análise
            </h3>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
              Os XMLs estão sendo processados e os resultados serão exibidos aqui.
            </p>
          </div>
        </div>
      ) : (
        /* =================================================
            EMPTY STATE
        ================================================= */

        <div
          className="
            flex min-h-0
            flex-1
            items-center justify-center
            p-8
          "
        >
          <div className="max-w-sm text-center">
            <div
              className="
                mx-auto
                flex h-16 w-16
                items-center justify-center
                rounded-2xl
                bg-slate-100
                text-slate-400
                dark:bg-slate-800
                dark:text-slate-500
              "
            >
              {hasFile ? (
                <Table2 className="h-7 w-7" />
              ) : (
                <FileArchive className="h-7 w-7" />
              )}
            </div>

            <h3 className="mt-4 text-sm font-black text-slate-700 dark:text-slate-200">
              {!hasFile
                ? "Importe um arquivo para começar"
                : !hasInspection
                  ? "Inspecione o ZIP"
                  : "Configure sua análise"}
            </h3>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
              {!hasFile
                ? "Selecione um ZIP contendo os XMLs das NF-es na área de configurações."
                : !hasInspection
                  ? "A inspeção identifica as NF-es válidas, duplicadas, cancelamentos e possíveis erros."
                  : "Defina agrupamentos, métricas e filtros. Depois execute a análise para visualizar a tabela."}
            </p>

            {hasInspection &&
              typeof onExecute ===
                "function" && (
                <button
                  type="button"
                  onClick={
                    onExecute
                  }
                  className="
                    mt-5
                    inline-flex
                    items-center justify-center
                    gap-2
                    rounded-xl
                    bg-[#175676]
                    px-4 py-2.5
                    text-xs font-black
                    text-white
                    transition-all
                    hover:opacity-90
                    active:scale-[0.99]
                    dark:bg-[#F2C94C]
                    dark:text-slate-900
                  "
                >
                  <Play className="h-3.5 w-3.5" />
                  Executar análise
                </button>
              )}
          </div>
        </div>
      )}

      {/* =====================================================
          COLUMN SELECTOR
      ===================================================== */}

      <ColumnSelector
        open={
          columnSelectorOpen
        }
        columns={columns}
        visibleColumns={
          visibleColumns
        }
        defaultVisibleColumns={
          defaultVisibleColumns
        }
        onChange={
          setVisibleColumns
        }
        onClose={() =>
          setColumnSelectorOpen(
            false,
          )
        }
      />
    </section>
  );

  // ========================================================
  // FULLSCREEN
  // ========================================================

  if (isFullscreen) {
    return (
      <div
        className="
          fixed inset-0
          z-[60]
          bg-white
          dark:bg-slate-900
        "
      >
        {content}
      </div>
    );
  }

  return content;
}
