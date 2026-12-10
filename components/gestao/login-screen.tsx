"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";

import { Logo } from "@/components/logo";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ArrowRightIcon, FlameIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { MeEstablishment } from "@/lib/api/types/me";
import { MeService } from "@/lib/services/MeService";
import { AuthService } from "@/lib/services/AuthService";
import { PAIRED_COOKIE } from "@/lib/session/cookies";
import { homeFor } from "@/lib/session/home";

import { PairPanel, PinPanel } from "./pin-panel";
import { greeting, useNow } from "@/lib/time";

/** Só caminhos internos no ?next= (evita redirecionar para outro site). */
function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/inicio";
}

/** Login do dono (AS-13) conforme Web-Login: formulário à esquerda, faixa grafite à direita. */
export function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const now = useNow(60_000);
  const { isReady, session, sessionExpired, signIn, selectEstablishment, pinLogin } = useSession();
  // Computador do caixa pareado (AS-34) abre na grade do PIN; o dono troca para e-mail e senha.
  const [mode, setMode] = useState<"email" | "pin" | "pair">("email");

  useEffect(() => {
    if (document.cookie.split("; ").includes(`${PAIRED_COOKIE}=1`)) setMode("pin");
  }, []);

  const unpaired = useCallback(() => setMode("email"), []);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState<MeEstablishment[] | null>(null);

  // Já entrou e tem casa escolhida: segue para a gestão.
  useEffect(() => {
    if (isReady && session?.establishmentId && !choices) {
      // Pelo PIN: o caixa cai no Caixa e quem só pesa, na Pesagem; o aparelho pode ter página própria (lib/session/home).
      const home = homeFor(session.kind, session.permissions);
      router.replace(params.get("next") ? next : home);
    }
  }, [choices, isReady, next, params, router, session]);

  // Entrou sem casa (conta com vários estabelecimentos): mostra a escolha.
  useEffect(() => {
    if (isReady && session && !session.establishmentId && !choices) {
      MeService.get()
        .then((me) => {
          // Conta sem restaurante (cadastro interrompido): termina o cadastro no web.
          if (me.establishments.length === 0) router.replace("/cadastro");
          else setChoices(me.establishments);
        })
        .catch((err) => setError(parseApiError(err).firstMessage()));
    }
  }, [choices, isReady, router, session]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});

    try {
      await signIn({ email: email.trim(), password });
    } catch (err) {
      const apiError = parseApiError(err);
      const fields = apiError.fieldErrors();
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) {
        setError(apiError.firstMessage());
      }
    } finally {
      setBusy(false);
    }
  }

  async function choose(establishmentId: string) {
    setBusy(true);
    setError(null);
    try {
      await selectEstablishment(establishmentId);
      setChoices(null);
      router.replace(next);
    } catch (err) {
      setError(parseApiError(err).firstMessage());
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <section className="flex items-center justify-center bg-gray-100 px-6 py-16">
        <div className="flex w-full max-w-[440px] flex-col gap-8">
          <Logo className="h-11 w-auto self-start" />

          {mode === "pin" && !choices ? (
            <>
              <PinPanel onPin={async (id, pin) => { await pinLogin(id, pin); }} onUnpaired={unpaired} />
              <button type="button" onClick={() => setMode("email")} className="self-start text-sm font-semibold underline">
                Sou o dono: entrar com e-mail e senha
              </button>
            </>
          ) : mode === "pair" && !choices ? (
            <PairPanel
              onPair={async (code) => {
                await AuthService.pairDevice(code);
                setMode("pin");
              }}
              onCancel={() => setMode("email")}
            />
          ) : choices ? (
            <div className="flex flex-col gap-4">
              <h1 className="font-display text-3xl leading-tight sm:text-4xl">Em qual casa você vai entrar?</h1>
              {error && <Notice tone="error">{error}</Notice>}
              <ul className="flex flex-col gap-2">
                {choices.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => choose(e.id)}
                      className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-4 text-left font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200"
                    >
                      {e.tradeName}
                      <ArrowRightIcon className="size-5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
              <div className="flex flex-col gap-2">
                <h1 className="font-display text-[44px] leading-[1.05]">{greeting(now)}! Vamos abrir a casa?</h1>
                <p className="text-gray-700">Entre com o e-mail da conta do restaurante.</p>
              </div>

              {sessionExpired && <Notice tone="warning">Sua sessão expirou. Entre novamente.</Notice>}
              {error && <Notice tone="error">{error}</Notice>}

              <Field label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrors.email} />
              <Field label="Senha" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} error={fieldErrors.password} />
              <a href="/esqueci-senha" className="-mt-2 self-end text-sm font-semibold text-black-800 underline">Esqueci minha senha</a>

              <Button type="submit" size="lg" loading={busy} className="mt-2">
                {!busy && <ArrowRightIcon className="size-5" />}
                Entrar
              </Button>

              <div className="flex flex-col gap-1 border-t border-gray-500 pt-5 text-sm text-gray-700">
                <p>
                  Ainda não tem conta? <a href="/cadastro" className="font-semibold text-black-800 underline">Assinar a Jantix</a>
                </p>
                <p>É funcionário? Use o app no celular e entre com seu PIN.</p>
                <p>
                  <button type="button" onClick={() => setMode("pair")} className="font-semibold text-black-800 underline">
                    Usar este computador como caixa
                  </button>
                </p>
              </div>
            </form>
          )}
        </div>
      </section>

      <section className="hidden flex-col justify-center gap-6 bg-black-800 px-14 text-white lg:flex">
        <FlameIcon className="size-10 text-signal-400" />
        <p className="font-display text-5xl leading-[1.1]">
          Sua cozinha produz.
          <br />A Jantix organiza.
        </p>
        <p className="max-w-sm text-lg text-gray-550">Comandas, churrasqueira, caixa, estoque e financeiro em um só lugar.</p>
      </section>
    </main>
  );
}
