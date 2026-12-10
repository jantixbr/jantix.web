"use client";

import { useEffect, useState } from "react";

import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { StaffDirectoryEntry } from "@/lib/api/types/menu";
import { AuthService } from "@/lib/services/AuthService";
import { cn } from "@/lib/utils";

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  cashier: "Caixa",
  waiter: "Garçom",
  grill: "Churrasqueiro",
  cook: "Cozinha",
  cleaning: "Limpeza",
};

export function roleLabel(roles: string[]) {
  return roles.map((r) => ROLE_LABELS[r] ?? r).join(" · ");
}

const PIN_LENGTH = 4;

/**
 * AS-34: computador do caixa pareado. Grade de quem tem PIN e o teclado; aceita digitar no teclado do computador.
 * 5 PINs errados travam o computador por 5 minutos (contado no servidor).
 */
export function PinPanel({ onPin, onUnpaired }: { onPin: (staffMemberId: string, pin: string) => Promise<void>; onUnpaired: () => void }) {
  const [people, setPeople] = useState<StaffDirectoryEntry[] | null>(null);
  const [selected, setSelected] = useState<StaffDirectoryEntry | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    AuthService.directory()
      .then((list) => setPeople(list.items))
      .catch((err) => {
        const apiError = parseApiError(err);
        if (apiError.status === 401 || apiError.status === 400) onUnpaired();
        else setError(apiError.firstMessage());
      });
  }, [onUnpaired]);

  async function submit(value: string) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await onPin(selected.id, value);
    } catch (err) {
      setError(parseApiError(err).firstMessage());
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  function digit(d: string) {
    if (busy || !selected || pin.length >= PIN_LENGTH) return;
    const next = pin + d;
    setPin(next);
    if (next.length === PIN_LENGTH) submit(next);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (/^\d$/.test(event.key)) digit(event.key);
      else if (event.key === "Backspace") setPin((p) => p.slice(0, -1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl leading-tight sm:text-4xl">Quem está no caixa?</h1>
        <p className="text-gray-700">Escolha seu nome e digite o PIN.</p>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {!people && !error && <p className="text-gray-700" role="status">Carregando a equipe…</p>}
      {people?.length === 0 && <Notice tone="info">Ninguém com PIN ainda. O dono cadastra o PIN de cada funcionário em Equipe.</Notice>}

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {people?.map((p) => {
          const active = selected?.id === p.id;
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setSelected(p);
                  setPin("");
                  setError(null);
                }}
                aria-pressed={active}
                className={cn(
                  "flex w-full flex-col items-center gap-1 rounded-xl bg-white px-2 py-3 ring-1 ring-inset ring-gray-500 hover:bg-gray-200",
                  active && "bg-signal-100 ring-2 ring-black-800 hover:bg-signal-100",
                )}
              >
                <span className={cn("flex size-10 items-center justify-center rounded-full text-sm font-bold", active ? "bg-signal-500 text-white" : "bg-gray-400")}>
                  {p.initials}
                </span>
                <span className="w-full truncate text-center text-sm font-bold">{p.name}</span>
                <span className="w-full truncate text-center text-xs text-gray-700">{roleLabel(p.roles)}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {selected && (
        <div className="flex flex-col items-center gap-4">
          <p className="font-semibold">PIN de {selected.name.split(" ")[0]}</p>
          <div className="flex gap-4" aria-label={`${pin.length} de ${PIN_LENGTH} números digitados`}>
            {Array.from({ length: PIN_LENGTH }, (_, i) => (
              <span key={i} className={cn("size-4 rounded-full border-2 border-black-800", i < pin.length && "bg-black-800", error && "border-support-red")} />
            ))}
          </div>
          <div className="grid w-full max-w-xs grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((key) =>
              key === "" ? (
                <span key="empty" />
              ) : (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => (key === "⌫" ? setPin((p) => p.slice(0, -1)) : digit(key))}
                  aria-label={key === "⌫" ? "Apagar" : key}
                  className="h-14 rounded-xl bg-white font-display text-2xl ring-1 ring-inset ring-gray-500 hover:bg-gray-200 disabled:opacity-60"
                >
                  {key}
                </button>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Pareia este computador como caixa (RG-31): código de 6 dígitos gerado em Configurações → Aparelhos. */
export function PairPanel({ onPair, onCancel }: { onPair: (code: string) => Promise<void>; onCancel: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (code.length !== 6) {
      setError("O código tem 6 dígitos.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onPair(code);
    } catch (err) {
      setError(parseApiError(err).firstMessage());
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl leading-tight sm:text-4xl">Usar este computador como caixa</h1>
        <p className="text-gray-700">
          O dono gera o código em Configurações → Aparelhos (tipo &quot;Aparelho do salão ou caixa&quot;). Depois, cada caixa entra com o próprio PIN.
        </p>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <label htmlFor="pair-code" className="text-sm font-semibold">Código de 6 dígitos</label>
      <input
        id="pair-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className="h-16 rounded-xl border border-gray-450 bg-white text-center font-display text-4xl tracking-[0.4em] focus:border-black-800 focus:outline-none focus:ring-2 focus:ring-signal-500/30"
        placeholder="000000"
      />
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="h-12 flex-1 rounded-xl bg-black-800 font-semibold text-white hover:bg-black-700 disabled:opacity-70">
          {busy ? "Pareando…" : "Parear"}
        </button>
        <button type="button" onClick={onCancel} className="h-12 rounded-xl px-4 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
          Voltar
        </button>
      </div>
    </form>
  );
}
