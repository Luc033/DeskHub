import React from "react";
import { Layers3, Plus, Trash2 } from "lucide-react";

export default function GroupBySection({
  groups,
  fields,
  maxGroups = 3,
  onAdd,
  onUpdate,
  onRemove,
}) {
  const hasGroups = groups?.length > 0;
  const canAdd = (groups?.length || 0) < maxGroups && (fields?.length || 0) > 0;

  return (
    <div className="space-y-3">
      {/* =====================================================
          LISTA DE AGRUPAMENTOS
      ===================================================== */}

      {hasGroups ? (
        <div className="space-y-2.5">
          {groups.map((group, index) => {
            const usedFields = new Set(
              groups
                .filter((item) => item.id !== group.id)
                .map((item) => item.field),
            );

            return (
              <div
                key={group.id}
                className="
                  group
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
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="
                        flex h-5 w-5 shrink-0 items-center justify-center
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
                      Agrupamento
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemove?.(group.id)}
                    title="Remover agrupamento"
                    aria-label="Remover agrupamento"
                    className="
                      flex h-7 w-7 shrink-0 items-center justify-center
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

                <select
                  value={group.field}
                  onChange={(event) =>
                    onUpdate?.(group.id, event.target.value)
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
                      disabled={usedFields.has(field.id)}
                    >
                      {field.label || field.id}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      ) : (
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
              flex h-9 w-9 items-center justify-center
              rounded-lg
              bg-white
              text-slate-400
              shadow-sm
              ring-1 ring-slate-200
              dark:bg-slate-900
              dark:ring-slate-700
            "
          >
            <Layers3 className="h-4 w-4" />
          </div>

          <p className="mt-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            Nenhum agrupamento
          </p>

          <p className="mt-1 text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
            Sem agrupamentos, o resultado será consolidado em uma única linha.
          </p>
        </div>
      )}

      {/* =====================================================
          ADICIONAR
      ===================================================== */}

      <button
        type="button"
        onClick={onAdd}
        disabled={!canAdd}
        className="
          flex w-full items-center justify-center gap-2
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
        Adicionar agrupamento
      </button>

      <div className="flex items-center justify-between gap-3 px-0.5">
        <p className="text-[9px] leading-relaxed text-slate-400 dark:text-slate-500">
          Organize os resultados por até {maxGroups} campos.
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
          {groups?.length || 0}/{maxGroups}
        </span>
      </div>
    </div>
  );
}
