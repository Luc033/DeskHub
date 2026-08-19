import React from "react";
import { ChevronDown } from "lucide-react";

export default function AnalysisAccordion({
  number,
  title,
  icon: Icon,
  open,
  onToggle,
  children,
  badge,
  disabled = false,
}) {
  return (
    <section
      className={`
        border-b border-slate-200 dark:border-slate-700
        transition-colors
        ${disabled ? "opacity-50" : ""}
      `}
    >
      <button
        type="button"
        onClick={disabled ? undefined : onToggle}
        disabled={disabled}
        aria-expanded={open}
        className={`
          w-full
          flex items-center justify-between
          gap-3
          px-4 py-4
          text-left
          transition-colors
          ${
            disabled
              ? "cursor-not-allowed"
              : "hover:bg-slate-50 dark:hover:bg-slate-800/70"
          }
        `}
      >
        <div className="min-w-0 flex items-center gap-3">
          {number !== undefined && number !== null && (
            <span
              className="
                flex h-6 w-6 shrink-0 items-center justify-center
                rounded-full
                bg-slate-100 dark:bg-slate-800
                text-[11px] font-black
                text-slate-600 dark:text-slate-300
              "
            >
              {number}
            </span>
          )}

          {Icon && (
            <span
              className="
                flex h-8 w-8 shrink-0 items-center justify-center
                rounded-lg
                bg-slate-100 dark:bg-slate-800
              "
            >
              <Icon className="h-4 w-4 text-slate-500 dark:text-slate-300" />
            </span>
          )}

          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                {title}
              </span>

              {badge !== undefined && badge !== null && badge !== "" && (
                <span
                  className="
                    shrink-0
                    rounded-full
                    bg-slate-100 dark:bg-slate-800
                    px-2 py-0.5
                    text-[10px] font-bold
                    text-slate-500 dark:text-slate-400
                  "
                >
                  {badge}
                </span>
              )}
            </div>
          </div>
        </div>

        <ChevronDown
          className={`
            h-4 w-4 shrink-0
            text-slate-400
            transition-transform duration-200 ease-out
            ${open ? "rotate-180" : "rotate-0"}
          `}
        />
      </button>

      <div
        className={`
          grid
          transition-[grid-template-rows,opacity]
          duration-250 ease-out
          ${
            open
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }
        `}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="px-4 pb-5">{children}</div>
        </div>
      </div>
    </section>
  );
}
