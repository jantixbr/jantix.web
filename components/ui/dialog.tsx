"use client";

import { useEffect, useId, useRef } from "react";

import { XIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/** Janela sobre a tela, com título, Esc para fechar e foco preso no conteúdo. */
export function Dialog({ title, description, onClose, children, className }: {
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input, select, textarea, button:not([data-close])")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black-900/50 px-3 py-6 sm:px-4 sm:py-16" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn("w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-6", className)}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="font-display text-2xl">{title}</h2>
            {description && <p className="mt-1 text-sm text-gray-700">{description}</p>}
          </div>
          <button type="button" data-close onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-gray-700 hover:bg-gray-200">
            <XIcon className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Select com rótulo, no mesmo visual do Field. */
export function SelectField({ label, value, onChange, children, id, className, disabled }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
  id?: string;
  className?: string;
  disabled?: boolean;
}) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={selectId} className="text-sm font-semibold">{label}</label>
      <select
        id={selectId}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 rounded-xl border border-gray-450 bg-white px-3 text-base focus:border-black-800 focus:outline-none focus:ring-2 focus:ring-signal-500/30 disabled:bg-gray-200"
      >
        {children}
      </select>
    </div>
  );
}
