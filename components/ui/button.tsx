import { forwardRef } from "react";

import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";
type Size = "md" | "lg";

const variants: Record<Variant, string> = {
  // Botão principal é grafite (brand.ink); brasa nunca é botão (theme.ts).
  primary: "bg-black-800 text-white hover:bg-black-700 disabled:bg-gray-600",
  secondary: "bg-white text-black-800 ring-1 ring-inset ring-gray-450 hover:bg-gray-200",
  ghost: "text-black-800 hover:bg-gray-200",
  danger: "bg-white text-support-tomato ring-1 ring-inset ring-gray-450 hover:bg-support-red/10",
  success: "bg-support-green text-white hover:bg-support-green/90",
};

const sizes: Record<Size, string> = {
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, className, disabled, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-70",
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />}
      {children}
    </button>
  );
});
