"use client";

import { useQuery } from "@tanstack/react-query";

import { BanknoteIcon, CardIcon, PixIcon, TicketIcon } from "@/components/ui/icons";
import { parseApiError } from "@/lib/api/parseApiError";
import { PAYMENT_LABELS, PaymentMethod } from "@/lib/api/types/cash";
import { CashService } from "@/lib/services/CashService";
import { EstablishmentService } from "@/lib/services/EstablishmentService";
import { cn } from "@/lib/utils";

export const cashKeys = {
  current: ["cash", "current"] as const,
  openTabs: ["floor", "tabs", "open"] as const,
  tab: (id: string) => ["floor", "tab", id] as const,
  payments: (id: string) => ["cash", "payments", id] as const,
  settings: ["establishment", "settings"] as const,
};

/** Turno aberto, ou null quando o caixa está fechado (CashClosed). */
export function useCurrentSession() {
  return useQuery({
    queryKey: cashKeys.current,
    queryFn: async () => {
      try {
        return await CashService.current();
      } catch (error) {
        if (parseApiError(error).hasCode("CashClosed")) return null;
        throw error;
      }
    },
  });
}

/** Formas aceitas na casa (EQ-16), na ordem do caixa. */
export function useAcceptedMethods() {
  const settings = useQuery({ queryKey: cashKeys.settings, queryFn: () => EstablishmentService.settings(), staleTime: 60_000 });
  const order: PaymentMethod[] = ["pix", "cash", "debit", "credit", "voucher"];
  return { settings, methods: order.filter((m) => settings.data?.paymentMethods.includes(m)) };
}

const ICONS: Record<PaymentMethod, (props: { className?: string }) => React.JSX.Element> = {
  pix: PixIcon,
  cash: BanknoteIcon,
  debit: CardIcon,
  credit: CardIcon,
  voucher: TicketIcon,
  other: CardIcon,
};

/** Formas de pagamento como botões grandes (CX-05). */
export function MethodPicker({ methods, value, onChange, size = "lg" }: { methods: PaymentMethod[]; value: PaymentMethod | null; onChange: (m: PaymentMethod) => void; size?: "lg" | "md" }) {
  return (
    <div role="radiogroup" aria-label="Forma de pagamento" className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3", methods.length > 4 ? "md:grid-cols-5" : "md:grid-cols-4")}>
      {methods.map((method) => {
        const Icon = ICONS[method];
        const active = value === method;
        return (
          <button
            key={method}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(method)}
            className={cn(
              "flex flex-col items-center justify-center gap-1.5 rounded-xl bg-white font-semibold ring-1 ring-inset ring-gray-500 hover:bg-gray-200",
              size === "lg" ? "h-[72px]" : "h-14 text-sm",
              active && "bg-signal-100 text-signal-700 ring-2 ring-black-800 hover:bg-signal-100",
            )}
          >
            <Icon className={cn(size === "lg" ? "size-5" : "size-4", active && "text-signal-600")} />
            {PAYMENT_LABELS[method]}
          </button>
        );
      })}
    </div>
  );
}

/** Campo de dinheiro com "R$" (centavos guardados em texto enquanto digita). */
export function MoneyField({ id, label, value, onChange, autoFocus, className, hint }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  className?: string;
  hint?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <div className="flex h-12 items-center gap-2 rounded-xl border border-gray-450 bg-white px-4 focus-within:border-black-800 focus-within:ring-2 focus-within:ring-signal-500/30">
        <span className="text-gray-700">R$</span>
        <input
          id={id}
          inputMode="decimal"
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d,.]/g, ""))}
          placeholder="0,00"
          className="w-full bg-transparent text-right text-base font-semibold focus:outline-none"
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
      </div>
      {hint && <p id={`${id}-hint`} className="text-sm text-gray-700">{hint}</p>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60", checked ? "bg-black-800" : "bg-gray-450")}
    >
      <span className={cn("absolute top-1 size-5 rounded-full bg-white transition-all", checked ? "left-6" : "left-1")} />
    </button>
  );
}
