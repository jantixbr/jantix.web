import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-6 sm:px-8 ${className}`}>{children}</div>;
}

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "ghost" | "brasa";
  size?: "md" | "lg";
  icon?: IconName;
  className?: string;
};

const variants = {
  primary: "bg-black-800 text-white hover:bg-black-600",
  ghost: "bg-white text-black-800 ring-1 ring-inset ring-gray-500 hover:bg-gray-200",
  brasa: "bg-signal-500 text-white hover:bg-signal-600",
} as const;

export function ButtonLink({ href, children, variant = "primary", size = "md", icon, className = "" }: ButtonLinkProps) {
  const sizes = size === "lg" ? "min-h-14 px-6 text-lg" : "min-h-12 px-5 text-base";
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2.5 rounded-2xl font-semibold transition-colors ${sizes} ${variants[variant]} ${className}`}
    >
      {children}
      {icon && <Icon name={icon} size={20} />}
    </Link>
  );
}

export function Eyebrow({ children, tone = "brasa" }: { children: ReactNode; tone?: "brasa" | "muted" | "light" }) {
  const color = tone === "brasa" ? "text-signal-600" : tone === "light" ? "text-signal-400" : "text-gray-700";
  return <span className={`text-sm font-bold uppercase tracking-widest ${color}`}>{children}</span>;
}

export function SectionTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`font-jx-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight text-balance ${className}`}>
      {children}
    </h2>
  );
}

export function Lead({ children, tone = "muted", className = "" }: { children: ReactNode; tone?: "muted" | "light"; className?: string }) {
  const color = tone === "light" ? "text-gray-550" : "text-gray-700";
  return <p className={`max-w-2xl text-lg leading-relaxed sm:text-xl ${color} ${className}`}>{children}</p>;
}

export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${className}`}>
      {children}
    </span>
  );
}
