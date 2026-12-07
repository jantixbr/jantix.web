import { forwardRef, useId } from "react";

import { cn } from "@/lib/utils";

type FieldProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string | null;
  hint?: string;
};

/** Campo com rótulo, dica e erro ligados ao input (acessível por leitor de tela). */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, error, hint, className, id, ...props }, ref) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-semibold text-black-800">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-12 rounded-xl border border-gray-450 bg-white px-4 text-base text-black-800 placeholder:text-gray-600",
          "focus:border-black-800 focus:outline-none focus:ring-2 focus:ring-signal-500/30",
          error && "border-support-red",
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-support-red">{error}</p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-sm text-gray-700">{hint}</p>
      ) : null}
    </div>
  );
});
