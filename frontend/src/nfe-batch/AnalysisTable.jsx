import React, { useMemo } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  SearchX,
  Table2,
} from "lucide-react";

// ==========================================================
// FORMATAÇÃO
// ==========================================================

function toNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  if (typeof value === "number") {
    return Number.isFinite(value)
      ? value
      : null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : null;
}

function formatMoney(value) {
  const number = toNumber(value);

  if (number === null) {
    return value ?? "-";
  }

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(number);
}

function formatNumber(value) {
  const number = toNumber(value);

  if (number === null) {
    return value ?? "-";
  }

  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 4,
  }).format(number);
}

function formatDate(value, includeTime = false) {
  if (!value) {
    return "-";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  if (includeTime) {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(date);
  }

  return new Intl.DateTimeFormat("pt-BR").format(date);
}

function formatBoolean(value) {
  if (value === true || value === "true" || value === 1 || value === "1") {
    return "Sim";
  }

  if (value === false || value === "false" || value === 0 || value === "0") {
    return "Não";
  }

  return String(value);
}

function formatCell(value, column) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "-";
  }

  const type = column?.type;

  if (type === "money") {
    return formatMoney(value);
  }

  if (
    ["number", "decimal", "integer"].includes(type)
  ) {
    return formatNumber(value);
  }

  if (type === "date") {
    return formatDate(value);
  }

  if (type === "datetime") {
    return formatDate(value, true);
  }

  if (type === "boolean") {
    return formatBoolean(value);
  }

  if (Array.isArray(value)) {
    return value.join(", ");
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

// ==========================================================
// TIPOS / ALINHAMENTO
// ==========================================================

function isNumericColumn(column) {
  return [
    "money",
    "number",
    "decimal",
    "integer",
  ].includes(column?.type);
}

function getCellAlignment(column) {
  if (isNumericColumn(column)) {
    return "text-right tabular-nums";
  }

  if (
    column?.type === "date" ||
    column?.type === "datetime"
  ) {
    return "text-center";
  }

  if (column?.type === "boolean") {
    return "text-center";
  }

  return "text-left";
}

function isNegativeValue(value, column) {
  if (!isNumericColumn(column)) {
    return false;
  }

  const number = toNumber(value);

  return number !== null && number < 0;
}

// ==========================================================
// COMPONENTE
// ==========================================================

export default function AnalysisTable({
  columns = [],
  rows = [],
  visibleColumns = [],
  sort,
  onSort,
  minHeight = 360,
  emptyTitle = "Nenhum resultado encontrado",
  emptyDescription = "Altere a configuração da análise e execute novamente.",
  searchActive = false,
}) {
  const visibleSet = useMemo(
    () => new Set(visibleColumns),
    [visibleColumns],
  );

  const renderedColumns = useMemo(() => {
    /*
     * Durante a primeira integração, se visibleColumns ainda não
     * tiver sido inicializado, mostramos todas as colunas.
     */
    if (
      !Array.isArray(visibleColumns) ||
      visibleColumns.length === 0
    ) {
      return columns;
    }

    return columns.filter((column) =>
      visibleSet.has(column.id),
    );
  }, [
    columns,
    visibleColumns,
    visibleSet,
  ]);

  function getSortDirection(columnId) {
    if (!sort) {
      return null;
    }

    if (Array.isArray(sort)) {
      const item = sort.find(
        (entry) =>
          entry.field === columnId ||
          entry.id === columnId,
      );

      return (
        item?.direction ||
        item?.order ||
        null
      );
    }

    if (
      sort.field === columnId ||
      sort.id === columnId
    ) {
      return (
        sort.direction ||
        sort.order ||
        null
      );
    }

    return null;
  }

  function renderSortIcon(columnId) {
    const direction =
      getSortDirection(columnId);

    if (direction === "asc") {
      return (
        <ArrowUp className="h-3 w-3" />
      );
    }

    if (direction === "desc") {
      return (
        <ArrowDown className="h-3 w-3" />
      );
    }

    return (
      <ArrowUpDown className="h-3 w-3 opacity-40" />
    );
  }

  const hasRows = rows.length > 0;

  return (
    <div
      className="
        relative
        min-h-0
        flex-1
        overflow-hidden
        bg-white
        dark:bg-slate-900
      "
    >
      {/* =====================================================
          TABELA
      ===================================================== */}

      {hasRows && renderedColumns.length > 0 ? (
        <div
          className="
            h-full
            min-h-0
            w-full
            overflow-auto
            overscroll-contain
            custom-scrollbar
          "
          style={{
            minHeight,
          }}
        >
          <table
            className="
              min-w-full
              border-separate
              border-spacing-0
              text-xs
            "
          >
            {/* =================================================
                HEADER FIXO
            ================================================= */}

            <thead className="sticky top-0 z-20">
              <tr>
                {renderedColumns.map(
                  (column) => {
                    const align =
                      getCellAlignment(
                        column,
                      );

                    const sortable =
                      typeof onSort ===
                      "function";

                    const sortDirection =
                      getSortDirection(
                        column.id,
                      );

                    return (
                      <th
                        key={column.id}
                        scope="col"
                        className={`
                          border-b border-r
                          border-slate-200
                          bg-slate-100/95
                          px-4 py-3
                          text-[10px]
                          font-black
                          uppercase
                          tracking-[0.05em]
                          text-slate-500
                          backdrop-blur-sm
                          first:border-l-0
                          last:border-r-0
                          dark:border-slate-700
                          dark:bg-slate-800/95
                          dark:text-slate-400
                          ${align}
                        `}
                      >
                        {sortable ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSort(
                                column,
                                sortDirection,
                              )
                            }
                            className={`
                              inline-flex
                              max-w-full
                              items-center
                              gap-1.5
                              rounded-md
                              outline-none
                              transition-colors
                              hover:text-[#175676]
                              focus-visible:ring-2
                              focus-visible:ring-[#175676]/20
                              dark:hover:text-[#F2C94C]
                              dark:focus-visible:ring-[#F2C94C]/20
                              ${
                                isNumericColumn(
                                  column,
                                )
                                  ? "justify-end"
                                  : ""
                              }
                            `}
                            title={`Ordenar por ${
                              column.label ||
                              column.id
                            }`}
                          >
                            <span className="whitespace-nowrap">
                              {column.label ||
                                column.id}
                            </span>

                            {renderSortIcon(
                              column.id,
                            )}
                          </button>
                        ) : (
                          <span className="whitespace-nowrap">
                            {column.label ||
                              column.id}
                          </span>
                        )}
                      </th>
                    );
                  },
                )}
              </tr>
            </thead>

            {/* =================================================
                LINHAS
            ================================================= */}

            <tbody>
              {rows.map(
                (row, rowIndex) => (
                  <tr
                    key={
                      row?.id ??
                      row?._id ??
                      rowIndex
                    }
                    className="
                      group
                      bg-white
                      transition-colors
                      even:bg-slate-50/45
                      hover:bg-[#175676]/[0.045]
                      dark:bg-slate-900
                      dark:even:bg-slate-800/20
                      dark:hover:bg-[#F2C94C]/[0.045]
                    "
                  >
                    {renderedColumns.map(
                      (column) => {
                        const rawValue =
                          row?.[
                            column.id
                          ];

                        const formatted =
                          formatCell(
                            rawValue,
                            column,
                          );

                        const negative =
                          isNegativeValue(
                            rawValue,
                            column,
                          );

                        const align =
                          getCellAlignment(
                            column,
                          );

                        const isEmpty =
                          rawValue === null ||
                          rawValue ===
                            undefined ||
                          rawValue === "";

                        return (
                          <td
                            key={
                              column.id
                            }
                            title={
                              formatted ===
                              "-"
                                ? undefined
                                : String(
                                    formatted,
                                  )
                            }
                            className={`
                              max-w-[420px]
                              border-b border-r
                              border-slate-100
                              px-4 py-3
                              align-middle
                              last:border-r-0
                              dark:border-slate-800
                              ${align}
                              ${
                                negative
                                  ? "font-semibold text-red-600 dark:text-red-400"
                                  : isEmpty
                                    ? "text-slate-300 dark:text-slate-600"
                                    : "text-slate-700 dark:text-slate-200"
                              }
                            `}
                          >
                            <div
                              className={`
                                ${
                                  isNumericColumn(
                                    column,
                                  )
                                    ? "whitespace-nowrap"
                                    : "min-w-[120px] whitespace-nowrap"
                                }
                              `}
                            >
                              {formatted}
                            </div>
                          </td>
                        );
                      },
                    )}
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* =================================================
            EMPTY STATE
        ================================================= */

        <div
          className="
            flex h-full
            min-h-[360px]
            items-center justify-center
            p-8
          "
          style={{
            minHeight,
          }}
        >
          <div className="max-w-sm text-center">
            <div
              className="
                mx-auto
                flex h-14 w-14
                items-center justify-center
                rounded-2xl
                bg-slate-100
                text-slate-400
                dark:bg-slate-800
                dark:text-slate-500
              "
            >
              {searchActive ? (
                <SearchX className="h-6 w-6" />
              ) : (
                <Table2 className="h-6 w-6" />
              )}
            </div>

            <h3 className="mt-4 text-sm font-black text-slate-700 dark:text-slate-200">
              {searchActive
                ? "Nenhuma linha corresponde à busca"
                : emptyTitle}
            </h3>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
              {searchActive
                ? "Limpe ou altere o termo pesquisado para visualizar outros resultados."
                : emptyDescription}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
