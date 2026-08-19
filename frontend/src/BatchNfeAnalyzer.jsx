import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  UploadCloud,
  FileArchive,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Settings2,
  Plus,
  Trash2,
  Play,
  RotateCw,
  Layers3,
  Sigma,
  Filter,
  Table2,
  FileCheck2,
  Info,
} from "lucide-react";

// ============================================================
// CONSTANTES
// ============================================================

const MAX_ZIP_SIZE_MB = 50;
const MAX_GROUPS = 3;

const AGGREGATION_LABELS = {
  sum: "Somar",
  avg: "Média",
  min: "Menor valor",
  max: "Maior valor",
  count: "Contar registros",
  countDistinct: "Contar distintos",
};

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

const TEXT_OPERATORS = [
  "equals",
  "notEquals",
  "contains",
  "notContains",
  "startsWith",
  "endsWith",
  "in",
  "notIn",
  "isEmpty",
  "isNotEmpty",
];

const NUMBER_OPERATORS = [
  "equals",
  "notEquals",
  "gt",
  "gte",
  "lt",
  "lte",
  "between",
  "in",
  "notIn",
  "isEmpty",
  "isNotEmpty",
];

const DATE_OPERATORS = [
  "equals",
  "before",
  "after",
  "between",
  "isEmpty",
  "isNotEmpty",
];

const EMPTY_VALUE_OPERATORS = ["isEmpty", "isNotEmpty"];

// ============================================================
// UTILITÁRIOS
// ============================================================

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function isNumericType(type) {
  return ["number", "integer", "decimal", "money"].includes(type);
}

function isDateType(type) {
  return type === "date" || type === "datetime";
}

function getFieldOperators(field) {
  if (!field) return TEXT_OPERATORS;

  if (isDateType(field.type)) {
    return DATE_OPERATORS;
  }

  if (isNumericType(field.type)) {
    return NUMBER_OPERATORS;
  }

  return TEXT_OPERATORS;
}

function getFieldAggregations(field) {
  if (!field) return [];

  if (Array.isArray(field.aggregations) && field.aggregations.length > 0) {
    return field.aggregations;
  }

  if (isNumericType(field.type)) {
    return ["sum", "avg", "min", "max", "count", "countDistinct"];
  }

  return ["count", "countDistinct"];
}

function getMetricAlias(metric) {
  return `${metric.aggregation}_${metric.field}`;
}

function formatMoney(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return value ?? "-";
  }

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(number);
}

function formatNumber(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return value ?? "-";
  }

  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 4,
  }).format(number);
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("pt-BR").format(date);
}

function formatCell(value, column) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  const type = column?.type;

  if (type === "money") {
    return formatMoney(value);
  }

  if (["number", "decimal", "integer"].includes(type)) {
    return formatNumber(value);
  }

  if (type === "date" || type === "datetime") {
    return formatDate(value);
  }

  return String(value);
}

async function readJsonResponse(response) {
  const text = await response.text();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch {
    return {
      error: text,
    };
  }
}

function parseSingleFilterValue(value, field) {
  if (isNumericType(field?.type)) {
    const number = Number(String(value).replace(",", "."));

    return Number.isFinite(number) ? number : value;
  }

  return value;
}

// ============================================================
// COMPONENTE
// ============================================================

export default function BatchNfeAnalyzer() {
  const inputRef = useRef(null);

  // ----------------------------------------------------------
  // CATÁLOGO
  // ----------------------------------------------------------

  const [catalog, setCatalog] = useState(null);
  const [catalogLoading, setCatalogLoading] = useState(true);

  // ----------------------------------------------------------
  // ARQUIVO
  // ----------------------------------------------------------

  const [file, setFile] = useState(null);
  const [inspection, setInspection] = useState(null);
  const [result, setResult] = useState(null);

  // ----------------------------------------------------------
  // UI
  // ----------------------------------------------------------

  const [isDragging, setIsDragging] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");

  // ----------------------------------------------------------
  // CONFIGURAÇÃO
  // ----------------------------------------------------------

  const [scope, setScope] = useState("nfe");

  const [groupBy, setGroupBy] = useState([
    {
      id: createId(),
      field: "naturezaOperacao",
    },
  ]);

  const [metrics, setMetrics] = useState([
    {
      id: createId(),
      field: "vNF",
      aggregation: "sum",
    },
  ]);

  const [filters, setFilters] = useState([]);

  const [includeCancelled, setIncludeCancelled] = useState(false);

  // ==========================================================
  // CATÁLOGO
  // ==========================================================

  useEffect(() => {
    let active = true;

    async function loadCatalog() {
      setCatalogLoading(true);

      try {
        const response = await fetch("/api/nfe/batch/catalog");

        const data = await readJsonResponse(response);

        if (!response.ok) {
          throw new Error(
            data.error || "Não foi possível carregar o catálogo.",
          );
        }

        if (active) {
          setCatalog(data);
        }
      } catch (err) {
        if (active) {
          setError(err.message);
        }
      } finally {
        if (active) {
          setCatalogLoading(false);
        }
      }
    }

    loadCatalog();

    return () => {
      active = false;
    };
  }, []);

  // ==========================================================
  // CAMPOS DO CATÁLOGO
  // ==========================================================

  const fields = useMemo(() => {
    if (!catalog) {
      return [];
    }

    // Suporta catálogo no formato:
    // fields: [...]
    if (Array.isArray(catalog.fields)) {
      return catalog.fields.filter(
        (field) => !field.scope || field.scope === scope,
      );
    }

    // Suporta:
    // fields: {
    //   nfe: [],
    //   item: []
    // }
    if (catalog.fields && Array.isArray(catalog.fields[scope])) {
      return catalog.fields[scope];
    }

    return [];
  }, [catalog, scope]);

  const fieldMap = useMemo(() => {
    return Object.fromEntries(fields.map((field) => [field.id, field]));
  }, [fields]);

  const groupableFields = useMemo(() => {
    return fields.filter((field) => field.groupable !== false);
  }, [fields]);

  const metricFields = useMemo(() => {
    return fields.filter((field) => getFieldAggregations(field).length > 0);
  }, [fields]);

  // ==========================================================
  // RESUMO DA INSPEÇÃO
  // ==========================================================

  const inspectionSummary = inspection?.summary || inspection?.metadata || {};

  // ==========================================================
  // ALTERAÇÃO DO ESCOPO
  // ==========================================================

  function changeScope(nextScope) {
    setScope(nextScope);

    setResult(null);
    setFilters([]);

    if (nextScope === "nfe") {
      setGroupBy([
        {
          id: createId(),
          field: "naturezaOperacao",
        },
      ]);

      setMetrics([
        {
          id: createId(),
          field: "vNF",
          aggregation: "sum",
        },
      ]);
    } else {
      setGroupBy([
        {
          id: createId(),
          field: "cfop",
        },
      ]);

      setMetrics([
        {
          id: createId(),
          field: "valorProduto",
          aggregation: "sum",
        },
      ]);
    }
  }

  // ==========================================================
  // ARQUIVO
  // ==========================================================

  function selectFile(selectedFile) {
    setError("");
    setInspection(null);
    setResult(null);

    if (!selectedFile) {
      setFile(null);
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".zip")) {
      setFile(null);

      setError("Selecione um arquivo ZIP contendo os XMLs das NF-es.");

      return;
    }

    const maxBytes = MAX_ZIP_SIZE_MB * 1024 * 1024;

    if (selectedFile.size > maxBytes) {
      setFile(null);

      setError(`O arquivo ultrapassa o limite de ${MAX_ZIP_SIZE_MB} MB.`);

      return;
    }

    setFile(selectedFile);
  }

  async function inspectZip() {
    if (!file) {
      setError("Selecione um arquivo ZIP primeiro.");
      return;
    }

    setIsInspecting(true);
    setError("");
    setInspection(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/nfe/batch/inspect", {
        method: "POST",
        body: formData,
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Não foi possível inspecionar o ZIP.");
      }

      setInspection(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsInspecting(false);
    }
  }

  // ==========================================================
  // AGRUPAMENTOS
  // ==========================================================

  function addGroup() {
    if (groupBy.length >= MAX_GROUPS) {
      return;
    }

    const used = new Set(groupBy.map((item) => item.field));

    const nextField = groupableFields.find((field) => !used.has(field.id));

    if (!nextField) {
      return;
    }

    setGroupBy((current) => [
      ...current,
      {
        id: createId(),
        field: nextField.id,
      },
    ]);

    setResult(null);
  }

  function updateGroup(id, field) {
    setGroupBy((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              field,
            }
          : item,
      ),
    );

    setResult(null);
  }

  function removeGroup(id) {
    setGroupBy((current) => current.filter((item) => item.id !== id));

    setResult(null);
  }

  // ==========================================================
  // MÉTRICAS
  // ==========================================================

  function addMetric() {
    const defaultField = scope === "nfe" ? "vNF" : "valorProduto";

    const field = fieldMap[defaultField] || metricFields[0];

    if (!field) {
      return;
    }

    const aggregations = getFieldAggregations(field);

    setMetrics((current) => [
      ...current,
      {
        id: createId(),
        field: field.id,
        aggregation: aggregations.includes("sum") ? "sum" : aggregations[0],
      },
    ]);

    setResult(null);
  }

  function updateMetricField(id, fieldId) {
    const field = fieldMap[fieldId];

    const availableAggregations = getFieldAggregations(field);

    setMetrics((current) =>
      current.map((metric) => {
        if (metric.id !== id) {
          return metric;
        }

        const aggregation = availableAggregations.includes(metric.aggregation)
          ? metric.aggregation
          : availableAggregations[0];

        return {
          ...metric,
          field: fieldId,
          aggregation,
        };
      }),
    );

    setResult(null);
  }

  function updateMetricAggregation(id, aggregation) {
    setMetrics((current) =>
      current.map((metric) =>
        metric.id === id
          ? {
              ...metric,
              aggregation,
            }
          : metric,
      ),
    );

    setResult(null);
  }

  function removeMetric(id) {
    if (metrics.length <= 1) {
      return;
    }

    setMetrics((current) => current.filter((metric) => metric.id !== id));

    setResult(null);
  }

  // ==========================================================
  // FILTROS
  // ==========================================================

  function addFilter() {
    const field = fields.find((item) => item.id === "status") || fields[0];

    if (!field) {
      return;
    }

    const operators = getFieldOperators(field);

    setFilters((current) => [
      ...current,
      {
        id: createId(),
        field: field.id,
        operator: operators[0],
        value: "",
        valueTo: "",
      },
    ]);

    setResult(null);
  }

  function updateFilterField(id, fieldId) {
    const field = fieldMap[fieldId];

    const operators = getFieldOperators(field);

    setFilters((current) =>
      current.map((filter) =>
        filter.id === id
          ? {
              ...filter,
              field: fieldId,
              operator: operators[0],
              value: "",
              valueTo: "",
            }
          : filter,
      ),
    );

    setResult(null);
  }

  function updateFilterOperator(id, operator) {
    setFilters((current) =>
      current.map((filter) =>
        filter.id === id
          ? {
              ...filter,
              operator,
              value: "",
              valueTo: "",
            }
          : filter,
      ),
    );

    setResult(null);
  }

  function updateFilterValue(id, property, value) {
    setFilters((current) =>
      current.map((filter) =>
        filter.id === id
          ? {
              ...filter,
              [property]: value,
            }
          : filter,
      ),
    );

    setResult(null);
  }

  function removeFilter(id) {
    setFilters((current) => current.filter((filter) => filter.id !== id));

    setResult(null);
  }

  // ==========================================================
  // SERIALIZAÇÃO DOS FILTROS
  // ==========================================================

  function serializeFilter(filter) {
    const field = fieldMap[filter.field];

    if (EMPTY_VALUE_OPERATORS.includes(filter.operator)) {
      return {
        field: filter.field,
        operator: filter.operator,
      };
    }

    if (filter.operator === "between") {
      return {
        field: filter.field,
        operator: filter.operator,
        value: [
          parseSingleFilterValue(filter.value, field),
          parseSingleFilterValue(filter.valueTo, field),
        ],
      };
    }

    if (filter.operator === "in" || filter.operator === "notIn") {
      const values = String(filter.value)
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
        .map((value) => parseSingleFilterValue(value, field));

      return {
        field: filter.field,
        operator: filter.operator,
        value: values,
      };
    }

    return {
      field: filter.field,
      operator: filter.operator,
      value: parseSingleFilterValue(filter.value, field),
    };
  }

  // ==========================================================
  // VALIDAÇÃO
  // ==========================================================

  function validateAnalysis() {
    if (!inspection) {
      return "Inspecione o arquivo ZIP antes de executar a análise.";
    }

    if (metrics.length === 0) {
      return "Adicione pelo menos uma métrica.";
    }

    const groupFields = groupBy.map((item) => item.field).filter(Boolean);

    if (new Set(groupFields).size !== groupFields.length) {
      return "Não repita o mesmo campo de agrupamento.";
    }

    const metricKeys = metrics.map(
      (metric) => `${metric.aggregation}:${metric.field}`,
    );

    if (new Set(metricKeys).size !== metricKeys.length) {
      return "Existem métricas duplicadas. Altere o campo ou a operação.";
    }

    for (const filter of filters) {
      if (!filter.field || !filter.operator) {
        return "Existe um filtro incompleto.";
      }

      if (EMPTY_VALUE_OPERATORS.includes(filter.operator)) {
        continue;
      }

      if (
        filter.value === null ||
        filter.value === undefined ||
        String(filter.value).trim() === ""
      ) {
        return "Preencha o valor de todos os filtros.";
      }

      if (
        filter.operator === "between" &&
        (filter.valueTo === null ||
          filter.valueTo === undefined ||
          String(filter.valueTo).trim() === "")
      ) {
        return 'O operador "Entre" exige dois valores.';
      }
    }

    return null;
  }

  // ==========================================================
  // EXECUTAR ANÁLISE
  // ==========================================================

  async function analyze() {
    const validationError = validateAnalysis();

    if (validationError) {
      setError(validationError);
      return;
    }

    setIsAnalyzing(true);
    setError("");
    setResult(null);

    try {
      const normalizedMetrics = metrics.map(({ field, aggregation }) => ({
        field,
        aggregation,
      }));

      const firstMetric = normalizedMetrics[0];

      const config = {
        scope,

        groupBy: groupBy.map((item) => item.field).filter(Boolean),

        metrics: normalizedMetrics,

        filters: filters.map(serializeFilter),

        sort: firstMetric
          ? [
              {
                field: getMetricAlias(firstMetric),
                direction: "desc",
              },
            ]
          : [],

        includeCancelled,
      };

      const formData = new FormData();

      formData.append("file", file);

      formData.append("config", JSON.stringify(config));

      const response = await fetch("/api/nfe/batch/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(data.error || "Não foi possível executar a análise.");
      }

      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsAnalyzing(false);
    }
  }

  // ==========================================================
  // RESET
  // ==========================================================

  function resetAnalyzer() {
    setFile(null);
    setInspection(null);
    setResult(null);
    setError("");
    setScope("nfe");

    setGroupBy([
      {
        id: createId(),
        field: "naturezaOperacao",
      },
    ]);

    setMetrics([
      {
        id: createId(),
        field: "vNF",
        aggregation: "sum",
      },
    ]);

    setFilters([]);
    setIncludeCancelled(false);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  // ==========================================================
  // RESULTADO
  // ==========================================================

  const analysis = result?.analysis;

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div className="h-[calc(100dvh-5.5rem)] min-h-0 overflow-y-auto overscroll-contain pr-1 sm:pr-2 pb-12">
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* =====================================================
            CABEÇALHO
        ===================================================== */}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <FileArchive className="h-6 w-6 text-[#1FA697]" />
              Análise de NF-e em lote
            </h2>

            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Importe um ZIP com XMLs e configure a análise de forma personalizada.
            </p>
          </div>

          {(file || inspection || result) && (
            <button
              type="button"
              onClick={resetAnalyzer}
              className="self-start md:self-auto flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              <RotateCw className="h-4 w-4" />
              Limpar análise
            </button>
          )}
        </div>

        {/* =====================================================
            ERRO
        ===================================================== */}

        {error && (
          <div className="flex items-start gap-3 p-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 animate-in fade-in slide-in-from-top-2 duration-300">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />

            <div>
              <strong className="block text-sm">
                Não foi possível concluir a operação
              </strong>

              <p className="text-sm mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* =====================================================
            ANTES DA INSPEÇÃO
        ===================================================== */}

        {!inspection ? (
          <div className="max-w-3xl mx-auto animate-in fade-in zoom-in-95 duration-500">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
                <h3 className="font-bold text-slate-800 dark:text-slate-100">
                  1. Arquivo
                </h3>

                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  O ZIP é processado temporariamente e os XMLs não são persistidos.
                </p>
              </div>

              <div className="p-6">
                <div
                  className={`
                    relative rounded-xl border-2 border-dashed
                    transition-all duration-300 cursor-pointer
                    ${
                      isDragging
                        ? "border-[#1FA697] bg-[#1FA697]/10 scale-[1.01] shadow-sm"
                        : "border-slate-300 dark:border-slate-600 hover:border-[#1FA697] hover:bg-slate-50/80 dark:hover:bg-slate-900/30"
                    }
                  `}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(event) => {
                    event.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setIsDragging(false);
                    selectFile(event.dataTransfer.files?.[0]);
                  }}
                >
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".zip,application/zip"
                    className="absolute inset-0 z-10 opacity-0 cursor-pointer"
                    onChange={(event) => selectFile(event.target.files?.[0])}
                  />

                  <div className="p-10 text-center pointer-events-none">
                    <div
                      className={`
                        h-16 w-16 mx-auto rounded-2xl
                        flex items-center justify-center
                        transition-all duration-300
                        ${
                          file
                            ? "bg-[#1FA697]/10 scale-105"
                            : "bg-slate-100 dark:bg-slate-700"
                        }
                      `}
                    >
                      {file ? (
                        <FileArchive className="h-8 w-8 text-[#1FA697]" />
                      ) : (
                        <UploadCloud className="h-8 w-8 text-slate-400" />
                      )}
                    </div>

                    <p className="font-bold text-slate-700 dark:text-slate-200 mt-4">
                      {file ? file.name : "Selecione ou arraste um arquivo ZIP"}
                    </p>

                    {!file && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                        ZIP contendo arquivos XML de NF-e
                      </p>
                    )}

                    {file && (
                      <span className="inline-flex mt-3 px-2.5 py-1 rounded-full bg-[#1FA697]/10 text-[#1FA697] text-xs font-bold">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </span>
                    )}

                    <p className="text-[11px] text-slate-400 mt-3">
                      Limite de {MAX_ZIP_SIZE_MB} MB
                    </p>
                  </div>
                </div>

                {file && (
                  <div className="flex justify-end mt-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <button
                      type="button"
                      onClick={inspectZip}
                      disabled={isInspecting}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#175676] dark:bg-[#F2C94C] text-white dark:text-slate-900 font-bold text-sm hover:opacity-90 disabled:opacity-50 transition-all active:scale-[0.98]"
                    >
                      {isInspecting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Inspecionando...
                        </>
                      ) : (
                        <>
                          <FileCheck2 className="h-4 w-4" />
                          Inspecionar ZIP
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* =====================================================
              DEPOIS DA INSPEÇÃO — GRID PRINCIPAL
          ===================================================== */

          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)] gap-6 items-start animate-in fade-in duration-700">
            {/* ===================================================
                COLUNA ESQUERDA — ARQUIVO + CONFIGURAÇÃO
            =================================================== */}

            <div className="min-w-0 space-y-6">
              {/* ARQUIVO COMPACTO */}

              {file && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden animate-in fade-in slide-in-from-top-4 zoom-in-95 duration-500">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-slate-800 dark:text-slate-100">
                        1. Arquivo
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        ZIP inspecionado e pronto para análise.
                      </p>
                    </div>

                    <CheckCircle2 className="h-5 w-5 text-[#1FA697] shrink-0" />
                  </div>

                  <div className="p-5">
                    <div className="flex items-center gap-4 p-4 rounded-xl border border-[#1FA697]/20 bg-[#1FA697]/5 dark:bg-[#1FA697]/10">
                      <div className="h-11 w-11 rounded-xl bg-[#1FA697]/10 flex items-center justify-center shrink-0">
                        <FileArchive className="h-5 w-5 text-[#1FA697]" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#1FA697]">
                          Arquivo carregado
                        </p>

                        <p
                          className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate mt-0.5"
                          title={file.name}
                        >
                          {file.name}
                        </p>

                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* RESUMO DA INSPEÇÃO */}

              <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-[#1FA697]" />

                  <div>
                    <h3 className="font-bold text-slate-800 dark:text-slate-100">
                      Arquivo validado
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Resumo encontrado durante a inspeção do ZIP.
                    </p>
                  </div>
                </div>

                <div className="p-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <SummaryCard
                    label="XMLs"
                    value={inspectionSummary.arquivosXml ?? 0}
                  />

                  <SummaryCard
                    label="NF-es únicas"
                    value={inspectionSummary.nfesUnicas ?? 0}
                  />

                  <SummaryCard
                    label="Duplicadas"
                    value={inspectionSummary.nfesDuplicadas ?? 0}
                  />

                  <SummaryCard
                    label="Cancelamentos"
                    value={inspectionSummary.eventosCancelamento ?? 0}
                  />

                  <SummaryCard
                    label="Outros XMLs"
                    value={inspectionSummary.outrosXmls ?? 0}
                  />

                  <SummaryCard
                    label="Erros"
                    value={inspectionSummary.erros ?? 0}
                  />
                </div>
              </div>

      {/* =====================================================
          CONSTRUTOR
      ===================================================== */}

      {inspection && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-700">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
            <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-[#175676] dark:text-[#F2C94C]" />
              2. Configurar análise
            </h3>
          </div>

          <div className="p-6 space-y-8">
            {/* =================================================
                ESCOPO
            ================================================= */}

            <section>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-400 mb-3">
                Escopo da análise
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ScopeButton
                  active={scope === "nfe"}
                  title="NF-e"
                  description="Uma linha lógica por nota fiscal."
                  onClick={() => changeScope("nfe")}
                />

                <ScopeButton
                  active={scope === "item"}
                  title="Itens da NF-e"
                  description="Uma linha lógica por produto/item."
                  onClick={() => changeScope("item")}
                />
              </div>

              <div className="flex items-start gap-2 mt-3 text-xs text-slate-500 dark:text-slate-400">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />

                <span>
                  Use NF-e para analisar valores totais da nota. Use Itens para
                  análises de CFOP, NCM, produtos e impostos por item.
                </span>
              </div>
            </section>

            {/* =================================================
                AGRUPAMENTOS
            ================================================= */}

            <section className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <SectionHeader
                icon={Layers3}
                title="Agrupamentos"
                description="Define como os resultados serão separados."
                action={
                  <button
                    type="button"
                    onClick={addGroup}
                    disabled={groupBy.length >= MAX_GROUPS}
                    className="flex items-center gap-1.5 text-xs font-bold text-[#175676] dark:text-[#F2C94C] disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar
                  </button>
                }
              />

              {groupBy.length === 0 ? (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/40 text-sm text-slate-500">
                  Nenhum agrupamento. O resultado será um total consolidado.
                </div>
              ) : (
                <div className="space-y-3">
                  {groupBy.map((group, index) => (
                    <div key={group.id} className="flex gap-3 items-center">
                      <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-500 shrink-0">
                        {index + 1}
                      </div>

                      <select
                        value={group.field}
                        onChange={(event) =>
                          updateGroup(group.id, event.target.value)
                        }
                        className="flex-1 px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#175676]"
                      >
                        {groupableFields.map((field) => (
                          <option key={field.id} value={field.id}>
                            {field.label || field.id}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => removeGroup(group.id)}
                        className="p-2.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                        title="Remover agrupamento"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-slate-400 mt-2">
                Máximo de {MAX_GROUPS} agrupamentos.
              </p>
            </section>

            {/* =================================================
                MÉTRICAS
            ================================================= */}

            <section className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <SectionHeader
                icon={Sigma}
                title="Métricas"
                description="Valores que serão calculados para cada grupo."
                action={
                  <button
                    type="button"
                    onClick={addMetric}
                    className="flex items-center gap-1.5 text-xs font-bold text-[#175676] dark:text-[#F2C94C]"
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar
                  </button>
                }
              />

              <div className="space-y-3">
                {metrics.map((metric, index) => {
                  const currentField = fieldMap[metric.field];

                  const aggregations = getFieldAggregations(currentField);

                  return (
                    <div
                      key={metric.id}
                      className="grid grid-cols-1 md:grid-cols-[32px_1fr_1fr_44px] gap-3 items-center"
                    >
                      <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-500">
                        {index + 1}
                      </div>

                      <select
                        value={metric.field}
                        onChange={(event) =>
                          updateMetricField(metric.id, event.target.value)
                        }
                        className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#175676]"
                      >
                        {metricFields.map((field) => (
                          <option key={field.id} value={field.id}>
                            {field.label || field.id}
                          </option>
                        ))}
                      </select>

                      <select
                        value={metric.aggregation}
                        onChange={(event) =>
                          updateMetricAggregation(metric.id, event.target.value)
                        }
                        className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#175676]"
                      >
                        {aggregations.map((aggregation) => (
                          <option key={aggregation} value={aggregation}>
                            {AGGREGATION_LABELS[aggregation] || aggregation}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={metrics.length <= 1}
                        onClick={() => removeMetric(metric.id)}
                        className="p-2.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-30 transition-colors"
                        title="Remover métrica"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* =================================================
                FILTROS
            ================================================= */}

            <section className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <SectionHeader
                icon={Filter}
                title="Filtros"
                description="Restringe os registros considerados no cálculo."
                action={
                  <button
                    type="button"
                    onClick={addFilter}
                    className="flex items-center gap-1.5 text-xs font-bold text-[#175676] dark:text-[#F2C94C]"
                  >
                    <Plus className="h-4 w-4" />
                    Adicionar filtro
                  </button>
                }
              />

              {filters.length === 0 ? (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/40 text-sm text-slate-500">
                  Nenhum filtro aplicado.
                </div>
              ) : (
                <div className="space-y-3">
                  {filters.map((filter) => {
                    const currentField = fieldMap[filter.field];

                    const operators = getFieldOperators(currentField);

                    const noValue = EMPTY_VALUE_OPERATORS.includes(
                      filter.operator,
                    );

                    const between = filter.operator === "between";

                    const isList =
                      filter.operator === "in" || filter.operator === "notIn";

                    return (
                      <div
                        key={filter.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30"
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_1.5fr_44px] gap-3">
                          <select
                            value={filter.field}
                            onChange={(event) =>
                              updateFilterField(filter.id, event.target.value)
                            }
                            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm dark:text-slate-200"
                          >
                            {fields.map((field) => (
                              <option key={field.id} value={field.id}>
                                {field.label || field.id}
                              </option>
                            ))}
                          </select>

                          <select
                            value={filter.operator}
                            onChange={(event) =>
                              updateFilterOperator(
                                filter.id,
                                event.target.value,
                              )
                            }
                            className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm dark:text-slate-200"
                          >
                            {operators.map((operator) => (
                              <option key={operator} value={operator}>
                                {OPERATOR_LABELS[operator] || operator}
                              </option>
                            ))}
                          </select>

                          <div>
                            {!noValue && (
                              <>
                                {between ? (
                                  <div className="grid grid-cols-2 gap-2">
                                    <FilterInput
                                      field={currentField}
                                      value={filter.value}
                                      onChange={(value) =>
                                        updateFilterValue(
                                          filter.id,
                                          "value",
                                          value,
                                        )
                                      }
                                      placeholder="Inicial"
                                    />

                                    <FilterInput
                                      field={currentField}
                                      value={filter.valueTo}
                                      onChange={(value) =>
                                        updateFilterValue(
                                          filter.id,
                                          "valueTo",
                                          value,
                                        )
                                      }
                                      placeholder="Final"
                                    />
                                  </div>
                                ) : (
                                  <FilterInput
                                    field={currentField}
                                    value={filter.value}
                                    onChange={(value) =>
                                      updateFilterValue(
                                        filter.id,
                                        "value",
                                        value,
                                      )
                                    }
                                    placeholder={
                                      isList ? "Ex.: PR, SC, RS" : "Valor"
                                    }
                                  />
                                )}

                                {isList && (
                                  <p className="text-[10px] text-slate-400 mt-1">
                                    Separe vários valores por vírgula.
                                  </p>
                                )}
                              </>
                            )}

                            {noValue && (
                              <div className="h-[42px] flex items-center px-3 text-xs text-slate-400">
                                Este operador não exige valor.
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFilter(filter.id)}
                            className="p-2.5 h-[42px] rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* =================================================
                CANCELADAS
            ================================================= */}

            <section className="border-t border-slate-200 dark:border-slate-700 pt-6">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCancelled}
                  onChange={(event) => {
                    setIncludeCancelled(event.target.checked);

                    setResult(null);
                  }}
                  className="mt-1 h-4 w-4 accent-[#175676]"
                />

                <div>
                  <span className="block text-sm font-bold text-slate-700 dark:text-slate-200">
                    Incluir NF-es canceladas
                  </span>

                  <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Por padrão, notas identificadas como canceladas não
                    participam dos cálculos.
                  </span>
                </div>
              </label>
            </section>

            {/* =================================================
                EXECUTAR
            ================================================= */}

            <div className="border-t border-slate-200 dark:border-slate-700 pt-6 flex justify-end">
              <button
                type="button"
                onClick={analyze}
                disabled={isAnalyzing || catalogLoading || metrics.length === 0}
                className="flex items-center gap-2 px-6 py-3 rounded-lg bg-[#175676] dark:bg-[#F2C94C] text-white dark:text-slate-900 font-bold text-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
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
          </div>
        </div>
      )}


            </div>

            {/* ===================================================
                COLUNA DIREITA — RESULTADO
            =================================================== */}

            <div className="min-w-0 xl:sticky xl:top-0">
              {analysis ? (
                <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden animate-in fade-in slide-in-from-right-6 duration-500">
                  <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        <Table2 className="h-5 w-5 text-[#1FA697]" />
                        Resultado da análise
                      </h3>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {analysis.summary?.groups ?? 0} grupos encontrados
                      </p>
                    </div>

                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#1FA697]/10 text-[#1FA697] text-[11px] font-bold">
                      {scope === "nfe" ? "NF-e" : "Itens"}
                    </span>
                  </div>

                  {/* RESUMO DO RESULTADO */}

                  <div className="p-4 grid grid-cols-2 lg:grid-cols-3 gap-3 border-b border-slate-200 dark:border-slate-700">
                    <SummaryCard
                      label="Registros origem"
                      value={analysis.summary?.sourceRecords ?? 0}
                    />

                    <SummaryCard
                      label="Após filtros"
                      value={analysis.summary?.filteredRecords ?? 0}
                    />

                    <SummaryCard
                      label="Grupos"
                      value={analysis.summary?.groups ?? 0}
                    />

                    <SummaryCard
                      label="NF-es canceladas excluídas"
                      value={analysis.summary?.excludedCancelledNfes ?? 0}
                    />

                    <SummaryCard
                      label="Registros cancelados excluídos"
                      value={analysis.summary?.excludedCancelledRecords ?? 0}
                    />
                  </div>

                  {/* TABELA */}

                  <div className="max-h-[calc(100dvh-17rem)] min-h-[320px] overflow-auto">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-900 shadow-sm">
                        <tr>
                          {(analysis.columns || []).map((column) => (
                            <th
                              key={column.id}
                              className="text-left px-5 py-3.5 text-[11px] uppercase tracking-wide font-black text-slate-500 dark:text-slate-400 whitespace-nowrap"
                            >
                              {column.label || column.id}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                        {(analysis.rows || []).map((row, rowIndex) => (
                          <tr
                            key={rowIndex}
                            className="even:bg-slate-50/60 dark:even:bg-slate-900/20 hover:bg-[#1FA697]/5 dark:hover:bg-[#1FA697]/10 transition-colors"
                          >
                            {(analysis.columns || []).map((column) => (
                              <td
                                key={column.id}
                                className="px-5 py-3.5 text-slate-700 dark:text-slate-200 whitespace-nowrap"
                              >
                                {formatCell(row[column.id], column)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {(!analysis.rows || analysis.rows.length === 0) && (
                      <div className="p-12 text-center">
                        <div className="h-14 w-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                          <Table2 className="h-6 w-6 text-slate-400" />
                        </div>

                        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 mt-3">
                          Nenhum resultado encontrado.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="min-h-[420px] bg-white dark:bg-slate-800 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center p-8 animate-in fade-in slide-in-from-right-4 duration-700">
                  <div className="text-center max-w-sm">
                    <div className="h-16 w-16 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                      <Table2 className="h-7 w-7 text-slate-400" />
                    </div>

                    <h3 className="font-bold text-slate-700 dark:text-slate-200 mt-4">
                      Resultado da análise
                    </h3>

                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                      Configure os agrupamentos, métricas e filtros ao lado e clique em{" "}
                      <strong className="text-slate-700 dark:text-slate-200">
                        Executar análise
                      </strong>
                      .
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="text-lg font-black text-slate-800 dark:text-slate-100 mt-1">
        {formatNumber(value)}
      </p>
    </div>
  );
}

function ScopeButton({ active, title, description, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        text-left p-4 rounded-xl border transition-all
        ${
          active
            ? "border-[#175676] dark:border-[#F2C94C] bg-[#175676]/5 dark:bg-[#F2C94C]/5"
            : "border-slate-200 dark:border-slate-700 hover:border-slate-400"
        }
      `}
    >
      <p
        className={`
          font-bold
          ${
            active
              ? "text-[#175676] dark:text-[#F2C94C]"
              : "text-slate-700 dark:text-slate-200"
          }
        `}
      >
        {title}
      </p>

      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
        {description}
      </p>
    </button>
  );
}

function SectionHeader({ icon: Icon, title, description, action }) {
  return (
    <div className="flex items-start justify-between gap-4 mb-4">
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center shrink-0">
          <Icon className="h-4 w-4 text-slate-500 dark:text-slate-300" />
        </div>

        <div>
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {title}
          </h4>

          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {description}
          </p>
        </div>
      </div>

      {action}
    </div>
  );
}

function FilterInput({ field, value, onChange, placeholder }) {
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
      step={isNumericType(field?.type) ? "any" : undefined}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-[#175676]"
    />
  );
}
