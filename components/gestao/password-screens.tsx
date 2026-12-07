"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { AuthService } from "@/lib/services/AuthService";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gray-100 px-6 py-16">
      <div className="flex w-full max-w-[440px] flex-col gap-8">
        <Logo className="h-11 w-auto self-start" />
        {children}
        <Link href="/entrar" className="inline-flex items-center gap-2 self-start text-sm font-semibold text-black-800 underline">
          <ArrowLeftIcon className="size-4" /> Voltar para entrar
        </Link>
      </div>
    </main>
  );
}

/** AS-14: pede o link de redefinição. A resposta é a mesma exista ou não a conta. */
export function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await AuthService.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(parseApiError(err).firstMessage());
    } finally {
      setBusy(false);
    }
  }

  return (
    <Frame>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[40px] leading-[1.05]">Esqueci minha senha</h1>
        <p className="text-gray-700">Informe o e-mail da conta. Mandamos um link para você criar uma senha nova.</p>
      </div>
      {sent ? (
        <Notice tone="success">
          Se houver uma conta com <strong>{email.trim()}</strong>, o link chega em alguns minutos. Ele vale por 1 hora e só funciona uma vez.
          Não chegou? Confira o spam.
        </Notice>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          {error && <Notice tone="error">{error}</Notice>}
          <Field label="E-mail" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" size="lg" loading={busy} disabled={!email.includes("@")}>
            {!busy && <ArrowRightIcon className="size-5" />} Mandar o link
          </Button>
        </form>
      )}
    </Frame>
  );
}

/** Tela do link do e-mail: senha nova, duas vezes. Depois, entra de novo com e-mail e senha. */
export function ResetPasswordScreen() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const mismatch = confirm.length > 0 && confirm !== password;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await AuthService.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      const parsed = parseApiError(err);
      const fieldErrors = parsed.fieldErrors();
      setFields(fieldErrors);
      if (!fieldErrors.password) setError(parsed.firstMessage());
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <Frame>
        <h1 className="font-display text-[40px] leading-[1.05]">Link incompleto</h1>
        <Notice tone="error">Abra o link direto do e-mail, ou peça outro.</Notice>
        <Link href="/esqueci-senha" className="font-semibold underline">Pedir um link novo</Link>
      </Frame>
    );
  }

  return (
    <Frame>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[40px] leading-[1.05]">Crie uma senha nova</h1>
        <p className="text-gray-700">Pelo menos 8 caracteres. Ao salvar, todas as sessões abertas da conta são encerradas.</p>
      </div>
      {done ? (
        <div className="flex flex-col gap-5">
          <Notice tone="success">Senha nova salva. Entre com ela.</Notice>
          <Link href="/entrar" className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-black-800 font-semibold text-white hover:bg-black-700">
            <ArrowRightIcon className="size-5" /> Entrar
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          {error && (
            <Notice tone="error">
              {error} <Link href="/esqueci-senha" className="font-semibold underline">Pedir outro link</Link>
            </Notice>
          )}
          <Field label="Senha nova" type="password" autoComplete="new-password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} error={fields.password} />
          <Field label="Repita a senha" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)}
            error={mismatch ? "As duas senhas estão diferentes." : undefined} />
          <Button type="submit" size="lg" loading={busy} disabled={password.length < 8 || password !== confirm}>
            {!busy && <CheckIcon className="size-5" />} Salvar senha nova
          </Button>
        </form>
      )}
    </Frame>
  );
}
