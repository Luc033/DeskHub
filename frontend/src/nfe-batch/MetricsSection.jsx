import React from "react";
import { Plus, Sigma, Trash2 } from "lucide-react";

const AGGREGATION_LABELS = {
  sum: "Somar",
  avg: "Média",
  min: "Menor valor",
  max: "Maior valor",
  count: "Contar registros",
  countDistinct: "Contar distintos",
};

export default function MetricsSection({
  metrics,
  fields,
  getAggregations,
  onAdd,
  onUpdateField,
  onUpdateAggregation,
  onRemove,
}) {
  const hasMetrics = metrics?.length > 0;
  const canAdd = (fields?.length || 0) > 0;

  return (
    <div className="space-y-3">
      {/* =====================================================
          LISTA DE MÉTRICAS
      ===================================================== */}

      {hasMetrics ? (
        <div className="space-y-2.5">
          {metrics.map((metric, index) => {
            const currentField = fields.find(
              (field) => field.id === metric.field,
            );

            const aggregations =
              getAggregations?.(currentField) || [];

            return (
              <div
                key={metric.id}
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
                      Métrica
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemove?.(metric.id)}
                    disabled={(metrics?.length || 0) <= 1}
                    title={
                      (metrics?.length || 0) <= 1
                        ? "Mantenha pelo menos uma métrica"
                        : "Remover métrica"
                    }
                    aria-label="Remover métrica"
                    className="
                      flex h-7 w-7 shrink-0 items-center justify-center
                      rounded-lg
                      text-slate-400
                      transition-colors
                      hover:bg-red-50
                      hover:text-red-600
                      disabled:cursor-not-allowed
                      disabled:opacity-30
                      dark:hover:bg-red-900/20
                      dark:hover:text-red-400
                    "
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      Campo
                    </label>

                    <select
                      value={metric.field}
                      onChange={(event) =>
                        onUpdateField?.(
                          metric.id,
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

                  <div>
                    <label className="mb-1 block text-[9px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      Operação
                    </label>

                    <select
                      value={metric.aggregation}
                      onChange={(event) =>
                        onUpdateAggregation?.(
                          metric.id,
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
                      {aggregations.map((aggregation) => (
                        <option
                          key={aggregation}
                          value={aggregation}
                        >
                          {AGGREGATION_LABELS[aggregation] ||
                            aggregation}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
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
            <Sigma className="h-4 w-4" />
          </div>

          <p className="mt-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            Nenhuma métrica configurada
          </p>

          <p className="mt-1 text-[10px] leading-relaxed text-slate-400 dark:text-slate-500">
            Adicione pelo menos uma métrica para calcular o resultado.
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
        Adicionar métrica
      </button>

      <div className="flex items-center justify-between gap-3 px-0.5">
        <p className="text-[9px] leading-relaxed text-slate-400 dark:text-slate-500">
          Combine várias métricas para comparar os resultados na mesma análise.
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
          {metrics?.length || 0}
        </span>
      </div>
    </div>
  );
}
