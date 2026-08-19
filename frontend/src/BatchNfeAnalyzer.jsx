import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  FileArchive,
  Filter,
  Layers3,
  Loader2,
  Play,
  RotateCw,
  Settings2,
  Sigma,
  SlidersHorizontal,
  X,
  ArrowLeft,
} from "lucide-react";

import AnalysisAccordion from "./nfe-batch/AnalysisAccordion";
import AnalysisSidebar from "./nfe-batch/AnalysisSidebar";
import FileSection from "./nfe-batch/FileSection";
import GroupBySection from "./nfe-batch/GroupBySection";
import MetricsSection from "./nfe-batch/MetricsSection";
import FiltersSection from "./nfe-batch/FiltersSection";
import AnalysisResults from "./nfe-batch/AnalysisResults";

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

export default function BatchNfeAnalyzer({ onBack }) {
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

  const [isInspecting, setIsInspecting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileConfigOpen, setMobileConfigOpen] = useState(false);

  const [openSections, setOpenSections] = useState({
    files: true,
    groupBy: false,
    metrics: false,
    filters: false,
  });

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

  function toggleSection(section) {
    setOpenSections((current) => ({
      ...current,
      [section]: !current[section],
    }));
  }

  function handleIncludeCancelledChange(checked) {
    setIncludeCancelled(checked);
    setResult(null);
  }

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

    setOpenSections((current) => ({
      ...current,
      files: true,
    }));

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

      setOpenSections({
        files: false,
        groupBy: true,
        metrics: false,
        filters: false,
      });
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

    setSidebarCollapsed(false);
    setMobileConfigOpen(false);
    setOpenSections({
      files: true,
      groupBy: false,
      metrics: false,
      filters: false,
    });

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

  const executeDisabled =
    !inspection || catalogLoading || metrics.length === 0 || isInspecting;

  const configurationContent = (
    <>
      {/* =====================================================
          ESCOPO
      ===================================================== */}

      <section className="border-b border-slate-200 px-4 py-4 dark:border-slate-700">
        <div className="mb-2.5 flex items-center gap-2">
          <Settings2 className="h-3.5 w-3.5 text-slate-400" />

          <span className="text-[10px] font-black uppercase tracking-[0.08em] text-slate-400 dark:text-slate-500">
            Escopo da análise
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => changeScope("nfe")}
            className={`
              rounded-lg px-3 py-2 text-xs font-bold transition-all
              ${
                scope === "nfe"
                  ? "bg-white text-[#175676] shadow-sm dark:bg-slate-900 dark:text-[#F2C94C]"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              }
            `}
          >
            NF-e
          </button>

          <button
            type="button"
            onClick={() => changeScope("item")}
            className={`
              rounded-lg px-3 py-2 text-xs font-bold transition-all
              ${
                scope === "item"
                  ? "bg-white text-[#175676] shadow-sm dark:bg-slate-900 dark:text-[#F2C94C]"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              }
            `}
          >
            Itens
          </button>
        </div>

        <p className="mt-2 text-[9px] leading-relaxed text-slate-400 dark:text-slate-500">
          {scope === "nfe"
            ? "Uma linha de origem representa uma NF-e normalizada."
            : "Uma linha de origem representa um item das NF-es processadas."}
        </p>
      </section>

      {/* =====================================================
          1. ARQUIVOS
      ===================================================== */}

      <AnalysisAccordion
        number={1}
        title="Arquivos"
        icon={FileArchive}
        open={openSections.files}
        onToggle={() => toggleSection("files")}
        badge={inspection ? "Pronto" : file ? "1" : null}
      >
        <FileSection
          file={file}
          inspected={Boolean(inspection)}
          onSelectFile={selectFile}
          onRemoveFile={() => selectFile(null)}
          onInspect={inspectZip}
          isInspecting={isInspecting}
        />
      </AnalysisAccordion>

      {/* =====================================================
          2. AGRUPAMENTOS
      ===================================================== */}

      <AnalysisAccordion
        number={2}
        title="Agrupamentos"
        icon={Layers3}
        open={openSections.groupBy}
        onToggle={() => toggleSection("groupBy")}
        badge={groupBy.length}
        disabled={!inspection}
      >
        <GroupBySection
          groups={groupBy}
          fields={groupableFields}
          maxGroups={MAX_GROUPS}
          onAdd={addGroup}
          onUpdate={updateGroup}
          onRemove={removeGroup}
        />
      </AnalysisAccordion>

      {/* =====================================================
          3. MÉTRICAS
      ===================================================== */}

      <AnalysisAccordion
        number={3}
        title="Métricas"
        icon={Sigma}
        open={openSections.metrics}
        onToggle={() => toggleSection("metrics")}
        badge={metrics.length}
        disabled={!inspection}
      >
        <MetricsSection
          metrics={metrics}
          fields={metricFields}
          getAggregations={getFieldAggregations}
          onAdd={addMetric}
          onUpdateField={updateMetricField}
          onUpdateAggregation={updateMetricAggregation}
          onRemove={removeMetric}
        />
      </AnalysisAccordion>

      {/* =====================================================
          4. FILTROS
      ===================================================== */}

      <AnalysisAccordion
        number={4}
        title="Filtros"
        icon={Filter}
        open={openSections.filters}
        onToggle={() => toggleSection("filters")}
        badge={filters.length || null}
        disabled={!inspection}
      >
        <FiltersSection
          filters={filters}
          fields={fields}
          getOperators={getFieldOperators}
          onAdd={addFilter}
          onUpdateField={updateFilterField}
          onUpdateOperator={updateFilterOperator}
          onUpdateValue={updateFilterValue}
          onRemove={removeFilter}
        />
      </AnalysisAccordion>
    </>
  );

  return (
    <div
      className="
        flex min-h-[calc(100dvh-5.5rem)] flex-col
        gap-3 pb-4
        xl:h-[calc(100dvh-5.5rem)]
        xl:min-h-0
        xl:overflow-hidden
      "
    >
      {/* =====================================================
          CABEÇALHO DA WORKSPACE
      ===================================================== */}

      <header className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                title="Voltar"
                aria-label="Voltar"
                className="
          flex h-9 w-9 shrink-0
          items-center justify-center
          rounded-lg
          border border-slate-300
          bg-white
          text-slate-500
          shadow-sm
          transition-all
          hover:border-[#1FA697]/60
          hover:bg-[#1FA697]/5
          hover:text-[#1FA697]
          dark:border-slate-700
          dark:bg-slate-800
          dark:text-slate-400
          dark:hover:border-[#F2C94C]/60
          dark:hover:bg-[#F2C94C]/5
          dark:hover:text-[#F2C94C]
        "
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}

            <FileArchive className="mt-1.5 h-6 w-6 shrink-0 text-[#1FA697] dark:text-[#F2C94C]" />

            <div className="min-w-0">
              <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100">
                Análise de NF-e em lote
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Importe um ZIP com XMLs e configure a análise de forma
                personalizada.
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Drawer em notebooks/telas menores */}

          <button
            type="button"
            onClick={() => setMobileConfigOpen(true)}
            className="
              inline-flex items-center justify-center gap-2
              rounded-lg border border-slate-200
              bg-white px-3 py-2
              text-xs font-bold text-slate-600
              shadow-sm transition-all
              hover:border-[#175676]/40
              hover:text-[#175676]
              xl:hidden
              dark:border-slate-700
              dark:bg-slate-900
              dark:text-slate-300
              dark:hover:border-[#F2C94C]/40
              dark:hover:text-[#F2C94C]
            "
          >
            <SlidersHorizontal className="h-4 w-4" />
            Configurar análise
          </button>

          {(file || inspection || result) && (
            <button
              type="button"
              onClick={resetAnalyzer}
              className="
                inline-flex items-center justify-center gap-2
                rounded-lg border border-slate-200
                bg-white px-3 py-2
                text-xs font-bold text-slate-500
                shadow-sm transition-colors
                hover:bg-slate-50
                hover:text-slate-800
                dark:border-slate-700
                dark:bg-slate-900
                dark:text-slate-400
                dark:hover:bg-slate-800
                dark:hover:text-white
              "
            >
              <RotateCw className="h-3.5 w-3.5" />
              Limpar análise
            </button>
          )}
        </div>
      </header>

      {/* =====================================================
          ERRO
      ===================================================== */}

      {error && (
        <div
          className="
            flex shrink-0 items-start gap-3
            rounded-xl border border-red-200
            bg-red-50 px-4 py-3
            text-red-700
            animate-in fade-in slide-in-from-top-2 duration-200
            dark:border-red-900/50
            dark:bg-red-900/20
            dark:text-red-400
          "
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />

          <div className="min-w-0">
            <strong className="block text-xs font-black">
              Não foi possível concluir a operação
            </strong>

            <p className="mt-0.5 break-words text-xs">{error}</p>
          </div>
        </div>
      )}

      {/* =====================================================
          WORKSPACE
      ===================================================== */}

      <div
        className="
          flex min-h-[620px] min-w-0 flex-1 gap-3
          xl:min-h-0
        "
      >
        <AnalysisSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((current) => !current)}
          includeCancelled={includeCancelled}
          onIncludeCancelledChange={handleIncludeCancelledChange}
          onExecute={analyze}
          isAnalyzing={isAnalyzing}
          executeDisabled={executeDisabled}
        >
          {configurationContent}
        </AnalysisSidebar>

        <AnalysisResults
          inspectionSummary={inspectionSummary}
          analysis={analysis}
          isAnalyzing={isAnalyzing}
          hasFile={Boolean(file)}
          hasInspection={Boolean(inspection)}
          onExecute={analyze}
          sidebarCollapsed={sidebarCollapsed}
          onOpenSidebar={() => setSidebarCollapsed(false)}
        />
      </div>

      {/* =====================================================
          DRAWER RESPONSIVO DE CONFIGURAÇÕES
      ===================================================== */}

      {mobileConfigOpen && (
        <>
          <button
            type="button"
            aria-label="Fechar configurações"
            onClick={() => setMobileConfigOpen(false)}
            className="
              fixed inset-0 z-[80]
              bg-slate-950/30
              backdrop-blur-[1px]
              animate-in fade-in duration-150
              xl:hidden
            "
          />

          <aside
            className="
              fixed bottom-0 left-0 top-0 z-[90]
              flex w-[min(360px,calc(100vw-1rem))]
              flex-col overflow-hidden
              border-r border-slate-200
              bg-white shadow-2xl
              animate-in slide-in-from-left-4 duration-200
              xl:hidden
              dark:border-slate-700
              dark:bg-slate-900
            "
          >
            <div
              className="
                flex h-[58px] shrink-0
                items-center justify-between gap-3
                border-b border-slate-200
                px-4
                dark:border-slate-700
              "
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  className="
                    flex h-8 w-8 shrink-0
                    items-center justify-center
                    rounded-lg
                    bg-[#175676]/10
                    dark:bg-[#F2C94C]/10
                  "
                >
                  <Settings2 className="h-4 w-4 text-[#175676] dark:text-[#F2C94C]" />
                </div>

                <div className="min-w-0">
                  <h3 className="truncate text-sm font-black text-slate-800 dark:text-slate-100">
                    Configurações da análise
                  </h3>

                  <p className="truncate text-[10px] text-slate-400 dark:text-slate-500">
                    Ajuste o processamento dos XMLs
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileConfigOpen(false)}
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

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain custom-scrollbar">
              {configurationContent}
            </div>

            <div
              className="
                shrink-0 border-t border-slate-200
                bg-white px-4 py-4
                dark:border-slate-700
                dark:bg-slate-900
              "
            >
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={includeCancelled}
                  onChange={(event) =>
                    handleIncludeCancelledChange(event.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#175676]"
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
                onClick={analyze}
                disabled={executeDisabled || isAnalyzing}
                className="
                  mt-4 flex w-full
                  items-center justify-center gap-2
                  rounded-xl bg-[#175676]
                  px-4 py-3
                  text-sm font-black text-white
                  transition-all hover:opacity-90
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                  dark:bg-[#F2C94C]
                  dark:text-slate-900
                "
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
          </aside>
        </>
      )}
    </div>
  );
}
