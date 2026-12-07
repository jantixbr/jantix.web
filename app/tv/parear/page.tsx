"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

import { Logo } from "@/components/logo";
import { useSession } from "@/components/session/session-provider";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";

/**
 * Pareamento da TV (TV-09, RG-31): o dono gera o código em Configurações → Aparelhos e digita aqui,
 * uma vez. Depois a TV abre direto na tela da estação ou no painel do cliente.
 */
export default function PairPage() {
  const router = useRouter();
  const { isReady, session, sessionExpired, pair } = useSession();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isReady && session) {
      router.replace("/tv");
    }
  }, [isReady, router, session]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (code.length !== 6) {
      setError("O código tem 6 dígitos.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await pair(code);
      router.replace("/tv");
    } catch (err) {
      setError(parseApiError(err).firstMessage());
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-black-800 p-12 text-white">
      <Logo variant="dark" className="h-16 w-auto" />
      <form onSubmit={submit} className="flex w-full max-w-xl flex-col gap-6 text-center">
        <h1 className="font-display text-5xl">Parear esta tela</h1>
        <p className="text-xl text-gray-550">
          No computador do dono, abra Configurações → Aparelhos e toque em &quot;Gerar código de pareamento&quot;. O código vale 10 minutos.
        </p>
        {sessionExpired && <Notice tone="warning">Este aparelho foi desligado ou a sessão expirou. Pareie de novo.</Notice>}
        <label htmlFor="code" className="sr-only">Código de 6 dígitos</label>
        <input
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "code-error" : undefined}
          className="h-24 rounded-3xl bg-black-700 text-center font-display text-6xl tracking-[0.4em] text-white ring-1 ring-inset ring-black-600 focus:outline-none focus:ring-2 focus:ring-signal-400"
          placeholder="000000"
        />
        {error && <p id="code-error" role="alert" className="text-xl text-tv-late">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="h-16 rounded-2xl bg-white text-2xl font-semibold text-black-800 hover:bg-gray-200 disabled:opacity-70"
        >
          {busy ? "Pareando…" : "Parear"}
        </button>
      </form>
    </main>
  );
}
