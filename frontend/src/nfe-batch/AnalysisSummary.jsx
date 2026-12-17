import React from "react";
import {
  AlertTriangle,
  Ban,
  Copy,
  FileCode2,
  Files,
  ReceiptText,
} from "lucide-react";

function StatItem({
  label,
  value,
  icon,
  tone = "default",
}) {
  const Icon = icon;
  const toneClasses = {
    default: {
      icon: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
      value: "text-slate-800 dark:text-slate-100",
    },

    primary: {
      icon: "bg-[#175676]/10 text-[#175676] dark:bg-[#F2C94C]/10 dark:text-[#F2C94C]",
      value: "text-[#175676] dark:text-[#F2C94C]",
    },

    success: {
      icon: "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400",
      value: "text-emerald-700 dark:text-emerald-400",
    },

    warning: {
      icon: "bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400",
      value: "text-amber-700 dark:text-amber-400",
    },

    danger: {
      icon: "bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400",
      value: "text-red-700 dark:text-red-400",
    },
  };

  const classes =
    toneClasses[tone] ||
    toneClasses.default;

  return (
    <div
      className="
        flex min-w-[132px] flex-1
        items-center gap-3
        rounded-xl
        border border-slate-200
        bg-white
        px-3 py-2.5
        shadow-sm
        dark:border-slate-700
        dark:bg-slate-900
      "
    >
      <div
        className={`
          flex h-8 w-8 shrink-0
          items-center justify-center
          rounded-lg
          ${classes.icon}
        `}
      >
        <Icon className="h-4 w-4" />
      </div>

      <div className="min-w-0">
        <p className="truncate text-[9px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
          {label}
        </p>

        <p
          className={`
            mt-0.5
            text-lg font-black
            leading-none
            ${classes.value}
          `}
        >
          {Number(value || 0).toLocaleString("pt-BR")}
        </p>
      </div>
    </div>
  );
}

export default function AnalysisSummary({
  summary,
}) {
  const data =
    summary || {};

  const items = [
    {
      label: "XMLs",
      value: data.arquivosXml ?? 0,
      icon: FileCode2,
      tone: "primary",
    },

    {
      label: "NF-e únicas",
      value: data.nfesUnicas ?? 0,
      icon: ReceiptText,
      tone: "success",
    },

    {
      label: "Duplicadas",
      value: data.nfesDuplicadas ?? 0,
      icon: Copy,
      tone:
        Number(data.nfesDuplicadas || 0) > 0
          ? "warning"
          : "default",
    },

    {
      label: "Cancelamentos",
      value:
        data.eventosCancelamento ?? 0,
      icon: Ban,
      tone:
        Number(
          data.eventosCancelamento || 0,
        ) > 0
          ? "warning"
          : "default",
    },

    {
      label: "Outros XMLs",
      value: data.outrosXmls ?? 0,
      icon: Files,
      tone: "default",
    },

    {
      label: "Erros",
      value: data.erros ?? 0,
      icon: AlertTriangle,
      tone:
        Number(data.erros || 0) > 0
          ? "danger"
          : "default",
    },
  ];

  return (
    <div
      className="
        grid
        grid-cols-2
        gap-2
        sm:grid-cols-3
        xl:grid-cols-6
      "
    >
      {items.map((item) => (
        <StatItem
          key={item.label}
          {...item}
        />
      ))}
    </div>
  );
}
