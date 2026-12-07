import { cn } from "@/lib/utils";

type Tone = "error" | "info" | "warning" | "success";

const tones: Record<Tone, string> = {
  error: "bg-support-red/10 text-support-red",
  info: "bg-support-blue-bg text-support-blue",
  warning: "bg-support-ambar-bg text-support-ambar",
  success: "bg-support-green/10 text-support-green",
};

export function Notice({ tone = "info", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-xl px-4 py-3 text-sm font-medium", tones[tone], className)}>
      {children}
    </div>
  );
}
