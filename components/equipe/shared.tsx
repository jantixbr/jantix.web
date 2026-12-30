"use client";

import Link from "next/link";

import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
import { AttendanceStatus, PayFrequency, PayStatus, StaffPaymentMethod } from "@/lib/api/types/workforce";
import { addDays } from "@/lib/money";
import { cn } from "@/lib/utils";

export const workforceKeys = {
  all: ["workforce"] as const,
  week: (start?: string) => ["workforce", "week", start ?? "hoje"] as const,
  payroll: (start?: string) => ["workforce", "payroll", start ?? "hoje"] as const,
  month: (id: string, month?: string) => ["workforce", "month", id, month ?? "atual"] as const,
  profile: (id: string) => ["workforce", "profile", id] as const,
};

/** FP-01: as abas da área Equipe. */
const TABS = [
  { href: "/equipe", label: "Funcionários" },
  { href: "/equipe/presenca", label: "Presença" },
  { href: "/equipe/pagamentos", label: "Pagamentos" },
  { href: "/equipe/metas", label: "Metas" },
] as const;

export function TeamTabs({ active }: { active: (typeof TABS)[number]["href"] }) {
  return (
    <nav aria-label="Áreas da equipe" className="mb-6 overflow-x-auto">
      <div className="inline-flex gap-1 rounded-2xl bg-gray-200 p-1">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={active === t.href ? "page" : undefined}
            className={cn("flex h-11 items-center whitespace-nowrap rounded-xl px-4 text-sm font-semibold",
              active === t.href ? "bg-white text-black-800 shadow-sm" : "text-gray-700 hover:bg-white/70")}>
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** "Semana de 07 a 13/12" com anterior e próxima (FP-15). */
export function WeekPicker({ start, end, onChange }: { start: string; end: string; onChange: (start: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => onChange(addDays(start, -7))} aria-label="Semana anterior"
        className="flex size-11 items-center justify-center rounded-xl ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
        <ArrowLeftIcon className="size-5" />
      </button>
      <span className="min-w-40 text-center font-semibold">{weekLabel(start, end)}</span>
      <button type="button" onClick={() => onChange(addDays(start, 7))} aria-label="Próxima semana"
        className="flex size-11 items-center justify-center rounded-xl ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
        <ArrowRightIcon className="size-5" />
      </button>
    </div>
  );
}

export function weekLabel(start: string, end: string) {
  const [, sm, sd] = start.split("-");
  const [, em, ed] = end.split("-");
  return sm === em ? `Semana de ${sd} a ${ed}/${em}` : `Semana de ${sd}/${sm} a ${ed}/${em}`;
}

/** "2026-12-07" → "07/12". */
export function dayMonth(iso: string) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

/** "2026-12-07" → "07/12/2026". */
export function fullDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function weekday(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

/** 5 → "5"; 5.5 → "5,5". */
export function formatDays(days: number) {
  return Number.isInteger(days) ? String(days) : days.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

/** FP-13: os quatro estados do dia, sempre com texto ou ícone além da cor (RG-23). */
export const ATTENDANCE: Record<AttendanceStatus, { label: string; short: string; cell: string; legend: string }> = {
  worked: { label: "Trabalhou", short: "✓", cell: "bg-support-green/10 text-support-green", legend: "bg-support-green/10 ring-support-green/40" },
  half: { label: "Meia diária", short: "½", cell: "bg-support-ambar-bg text-support-ambar", legend: "bg-support-ambar-bg ring-support-ambar/40" },
  absent: { label: "Faltou", short: "—", cell: "bg-support-red/10 text-support-red", legend: "bg-support-red/10 ring-support-red/40" },
  day_off: { label: "Folga", short: "folga", cell: "bg-gray-200 text-gray-700", legend: "bg-gray-200 ring-gray-450" },
};

/** Ordem do toque na grade: vazio → Trabalhou → Meia → Faltou → Folga → vazio. */
export const ATTENDANCE_CYCLE: (AttendanceStatus | null)[] = [null, "worked", "half", "absent", "day_off"];

export const FREQUENCY_LABELS: Record<PayFrequency, string> = { daily: "Dia", weekly: "Semana", biweekly: "Quinzena", monthly: "Mês" };

export const METHOD_LABELS: Record<StaffPaymentMethod, string> = { pix: "Pix", cash: "Dinheiro", cash_drawer: "Dinheiro do caixa" };

/** Situação do pagamento com texto (RG-23). */
export function PayStatusBadge({ status }: { status: PayStatus }) {
  const meta: Record<PayStatus, { label: string; className: string }> = {
    due: { label: "A pagar", className: "bg-support-ambar-bg text-support-ambar" },
    paid: { label: "Pago", className: "bg-support-green/10 text-support-green" },
    accumulating: { label: "Acumulando", className: "bg-support-blue-bg text-support-blue" },
    none: { label: "—", className: "text-gray-700" },
  };
  const m = meta[status];
  return <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-bold", m.className)}>{m.label}</span>;
}

/** Abre o PDF numa aba nova (ou baixa, se o navegador bloquear). */
export function openPdf(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
