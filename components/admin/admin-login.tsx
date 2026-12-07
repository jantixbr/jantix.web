"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";

import { Logo } from "@/components/logo";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ArrowRightIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { AdminService } from "@/lib/services/AdminService";

/**
 * Login da área da equipe da Jantix (AD-01). Mesma conta de e-mail e senha; depois a API confirma o superadmin.
 * Conta comum: avisa e sai, sem mostrar nada da área.
 */
export function AdminLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next")?.startsWith("/admin") ? params.get("next")! : "/admin";
  const { signIn, signOut } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn({ email: email.trim(), password });
    } catch (err) {
      setError(parseApiError(err).firstMessage());
      setBusy(false);
      return;
    }

    try {
      await AdminService.check();
      router.replace(next);
    } catch {
      await signOut();
      setError("Esta conta não é da equipe da Jantix.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-black-800 px-6 py-16">
      <div className="flex w-full max-w-[420px] flex-col gap-8 rounded-3xl bg-white p-8">
        <div className="flex items-center gap-2">
          <Logo className="h-9 w-auto" />
          <span className="rounded-md bg-signal-500 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-black-900">Admin</span>
        </div>
        <div>
          <h1 className="font-display text-3xl">Equipe da Jantix</h1>
          <p className="text-gray-700">Área interna. Restaurantes entram pelo login da gestão.</p>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          {error && <Notice tone="error">{error}</Notice>}
          <Field label="E-mail" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field label="Senha" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" size="lg" loading={busy} disabled={!email || !password}>
            {!busy && <ArrowRightIcon className="size-5" />} Entrar
          </Button>
        </form>
      </div>
    </main>
  );
}
