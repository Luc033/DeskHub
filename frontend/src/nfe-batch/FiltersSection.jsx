import React from "react";
import {
  Filter,
  Plus,
  Trash2,
} from "lucide-react";

const OPERATOR_LABELS = {
  equals: "Igual a",
  notEquals: "Diferente de",
  contains: "Contém",
  notContains: "Não contém",
  startsWith: "Começa com",
  endsWith: "Termina com",
  gt: "Maior que",
  gte: "Maior ou igual",
  lt: "Menor que",
  lte: "Menor ou igual",
  between: "Entre",
  in: "Está em",
  notIn: "Não está em",
  before: "Antes de",
  after: "Depois de",
  isEmpty: "Está vazio",
  isNotEmpty: "Não está vazio",
};

const EMPTY_VALUE_OPERATORS = [
  "isEmpty",
  "isNotEmpty",
];

function isNumericType(type) {
  return [
    "number",
    "integer",
    "decimal",
    "money",
  ].includes(type);
}

function isDateType(type) {
  return type === "date" || type === "datetime";
}

function FilterValueInput({
  field,
  value,
  onChange,
  placeholder,
}) {
  let type = "text";

  if (isDateType(field?.type)) {
    type = "date";
  }

  if (isNumericType(field?.type)) {
    type = "number";
  }

  return (
    <input
      type={type}
      value={value ?? ""}
      step={
        isNumericType(field?.type)
          ? "any"
          : undefined
      }
      onChange={(event) =>
        onChange?.(event.target.value)
      }
      placeholder={placeholder}
      className="
        w-full
        rounded-lg
        border border-slate-300
        bg-white
        px-3 py-2.5
        text-xs
        text-slate-700
        outline-none
        transition
        placeholder:text-slate-400
        focus:border-[#175676]
        focus:ring-2 focus:ring-[#175676]/15
        dark:border-slate-700
        dark:bg-slate-800
        dark:text-slate-200
        dark:placeholder:text-slate-500
        dark:focus:border-[#F2C94C]
        dark:focus:ring-[#F2C94C]/15
      "
    />
  );
}

export default function FiltersSection({
  filters,
  fields,
  getOperators,
  onAdd,
  onUpdateField,
  onUpdateOperator,
  onUpdateValue,
  onRemove,
}) {
  const hasFilters =
    filters?.length > 0;

  const canAdd =
    (fields?.length || 0) > 0;

  return (
    <div className="space-y-3">
      {/* =====================================================
          FILTROS
      ===================================================== */}

      {hasFilters ? (
        <div className="space-y-3">
          {filters.map((filter, index) => {
            const currentField =
              fields.find(
                (field) =>
                  field.id === filter.field,
              );

            const operators =
              getOperators?.(currentField) || [];

            const noValue =
              EMPTY_VALUE_OPERATORS.includes(
                filter.operator,
              );

            const isBetween =
              filter.operator === "between";

            const isList =
              filter.operator === "in" ||
              filter.operator === "notIn";

            return (
              <div
                key={filter.id}
                className="
                  rounded-xl
                  border border-slate-200
                  bg-white
                  p-3
                  transition-colors
                  hover:border-slate-300
                  dark:border-slate-700
                  dark:bg-slate-900
                  dark:hover:border-slate-600
                "
              >
                {/* HEADER */}

                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="
                        flex h-5 w-5 shrink-0
                        items-center justify-center
                        rounded-full
                        bg-[#175676]/10
                        text-[9px] font-black
                        text-[#175676]
                        dark:bg-[#F2C94C]/10
                        dark:text-[#F2C94C]
                      "
                    >
                      {index + 1}
                    </span>

                    <span className="truncate text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      Filtro
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onRemove?.(filter.id)
                    }
                    title="Remover filtro"
                    aria-label="Remover filtro"
                    className="
                      flex h-7 w-7 shrink-0
                      items-center justify-center
                      rounded-lg
                      text-slate-400
                      transition-colors
                      hover:bg-red-50
                      hover:text-red-600
                      dark:hover:bg-red-900/20
                      dark:hover:text-red-400
                    "
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* CAMPO */}

                <div>
                  <label className="mb-1 block text-[9px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Campo
                  </label>

                  <select
                    value={filter.field}
                    onChange={(event) =>
                      onUpdateField?.(
                        filter.id,
                        event.target.value,
                      )
                    }
                    className="
                      w-full
                      rounded-lg
                      border border-slate-300
                      bg-white
                      px-3 py-2.5
                      text-xs font-medium
                      text-slate-700
                      outline-none
                      transition
                      focus:border-[#175676]
                      focus:ring-2 focus:ring-[#175676]/15
                      dark:border-slate-700
                      dark:bg-slate-800
                      dark:text-slate-200
                      dark:focus:border-[#F2C94C]
                      dark:focus:ring-[#F2C94C]/15
                    "
                  >
                    {fields.map((field) => (
                      <option
                        key={field.id}
                        value={field.id}
                      >
                        {field.label || field.id}
                      </option>
                    ))}
                  </select>
                </div>

                {/* OPERADOR */}

                <div className="mt-2.5">
                  <label className="mb-1 block text-[9px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Operador
                  </label>

                  <select
                    value={filter.operator}
                    onChange={(event) =>
                      onUpdateOperator?.(
                        filter.id,
                        event.target.value,
                      )
                    }
                    className="
                      w-full
                      rounded-lg
                      border border-slate-300
                      bg-white
                      px-3 py-2.5
                      text-xs font-medium
                      text-slate-700
                      outline-none
                      transition
                      focus:border-[#175676]
                      focus:ring-2 focus:ring-[#175676]/15
                      dark:border-slate-700
                      dark:bg-slate-800
                      dark:text-slate-200
                      dark:focus:border-[#F2C94C]
                      dark:focus:ring-[#F2C94C]/15
                    "
                  >
                    {operators.map(
                      (operator) => (
                        <option
                          key={operator}
                          value={operator}
                        >
                          {OPERATOR_LABELS[
                            operator
                          ] || operator}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                {/* VALOR */}

                <div className="mt-2.5">
                  <label className="mb-1 block text-[9px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Valor
                  </label>

                  {noValue ? (
                    <div
                      className="
                        flex min-h-[42px]
                        items-center
                        rounded-lg
                        border border-dashed
                        border-slate-200
                        bg-slate-50
                        px-3
                        text-[10px]
                        leading-relaxed
                        text-slate-400
                        dark:border-slate-700
                        dark:bg-slate-800/40
                        dark:text-slate-500
                      "
                    >
                      Este operador não exige um valor.
                    </div>
                  ) : isBetween ? (
                    <div className="grid grid-cols-1 gap-2">
                      <FilterValueInput
                        field={currentField}
                        value={filter.value}
                        onChange={(value) =>
                          onUpdateValue?.(
                            filter.id,
                            "value",
                            value,
                          )
                        }
                        placeholder="Valor inicial"
                      />

                      <div className="flex items-center gap-2">
                        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />

                        <span className="text-[9px] font-bold uppercase text-slate-400 dark:text-slate-500">
                          e
                        </span>

                        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                      </div>

                      <FilterValueInput
                        field={currentField}
                        value={filter.valueTo}
                        onChange={(value) =>
                          onUpdateValue?.(
                            filter.id,
                            "valueTo",
                            value,
                          )
                        }
                        placeholder="Valor final"
                      />
                    </div>
                  ) : (
                    <>
                      <FilterValueInput
                        field={currentField}
                        value={filter.value}
                        onChange={(value) =>
                          onUpdateValue?.(
                            filter.id,
                            "value",
                            value,
                          )
                        }
                        placeholder={
                          isList
                            ? "Ex.: PR, SC, RS"
                            : "Informe um valor"
                        }
                      />

                      {isList && (
                        <p className="mt-1.5 text-[9px] leading-relaxed text-slate-400 dark:text-slate-500">
                          Informe vários valores separados por vírgula.
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* RESUMO DO FILTRO */}

                {currentField && (
                  <div
                    className="
                      mt-3
                      rounded-lg
                      bg-slate-50
                      px-3 py-2
                      dark:bg-slate-800/40
                    "
                  >
                    <p className="text-[9px] leading-relaxed text-slate-400 dark:text-slate-500">
                      <span className="font-bold text-slate-500 dark:text-slate-400">
                        {currentField.label ||
                          currentField.id}
                      </span>{" "}
                      ·{" "}
                      {OPERATOR_LABELS[
                        filter.operator
                      ] || filter.operator}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* =================================================
            ESTADO VAZIO
        ================================================= */

        <div
          className="
            rounded-xl
            border border-dashed border-slate-300
            bg-slate-50/70
            px-3 py-4
            text-center
            dark:border-slate-700
            dark:bg-slate-800/40
          "
        >
          <div
            className="
              mx-auto
              flex h-9 w-9
              items-center justify-center
              rounded-lg
              bg-white
              text-slate-400
              shadow-sm
              ring-1 ring-slate-200
              dark:bg-slate-900
              dark:ring-slate-700
            "
          >
            <Filter className="h-4 w-4" />
          </div>

          <p className="mt-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            Nenhum filtro aplicado
          </p>

          <p className="mt-1 text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
            Todos os registros válidos participarão da análise.
          </p>
        </div>
      )}

      {/* =====================================================
          ADICIONAR FILTRO
      ===================================================== */}

      <button
        type="button"
        onClick={onAdd}
        disabled={!canAdd}
        className="
          flex w-full
          items-center justify-center gap-2
          rounded-lg
          border border-dashed border-slate-300
          bg-white
          px-3 py-2.5
          text-xs font-bold
          text-[#175676]
          transition-all
          hover:border-[#175676]
          hover:bg-[#175676]/5
          disabled:cursor-not-allowed
          disabled:opacity-40
          dark:border-slate-700
          dark:bg-slate-900
          dark:text-[#F2C94C]
          dark:hover:border-[#F2C94C]
          dark:hover:bg-[#F2C94C]/5
        "
      >
        <Plus className="h-3.5 w-3.5" />
        Adicionar filtro
      </button>

      <div className="flex items-center justify-between gap-3 px-0.5">
        <p className="text-[9px] leading-relaxed text-slate-400 dark:text-slate-500">
          Combine vários filtros para restringir os registros processados.
        </p>

        <span
          className="
            shrink-0
            rounded-full
            bg-slate-100
            px-2 py-0.5
            text-[9px] font-bold
            text-slate-500
            dark:bg-slate-800
            dark:text-slate-400
          "
        >
          {filters?.length || 0}
        </span>
      </div>
    </div>
  );
}
