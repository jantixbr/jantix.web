import { cn } from "@/lib/utils";

/** Carregando ou erro numa tela grande: texto grande, centralizado. */
export function TvStatus({ dark = false, loading = false, message, children }: { dark?: boolean; loading?: boolean; message?: string; children?: React.ReactNode }) {
  return (
    <main className={cn("flex min-h-dvh flex-col items-center justify-center gap-6 p-12 text-center", dark ? "bg-black-800 text-white" : "bg-gray-100 text-black-800")}>
      {loading ? (
        <span className="size-14 animate-spin rounded-full border-4 border-signal-500 border-r-transparent" role="status" aria-label="Carregando" />
      ) : (
        <p className="max-w-3xl text-3xl font-semibold">{message}</p>
      )}
      {children}
    </main>
  );
}
