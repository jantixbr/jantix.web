"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";

import { Logo } from "@/components/logo";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ArrowRightIcon, CardIcon, CheckIcon, PixIcon, ReceiptIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { SubscriptionPaymentMethod } from "@/lib/api/types/billing";
import { isValidDocument, isValidEmail, isValidMobile, maskDocument, maskPhone, onlyDigits, toE164 } from "@/lib/br";
import { plan } from "@/lib/landing";
import { BillingService } from "@/lib/services/BillingService";
import { AuthService } from "@/lib/services/AuthService";
import { EstablishmentService } from "@/lib/services/EstablishmentService";
import { cn } from "@/lib/utils";

const PROVIDER = process.env.NEXT_PUBLIC_BILLING_PROVIDER ?? "mock";

/** Versão dos documentos legais em vigor (jantix.database/scripts/91_seed_privacy.sql). */
const CONSENT_VERSION = "2026-12";

const METHODS: { key: SubscriptionPaymentMethod; label: string; hint: string; icon: typeof PixIcon }[] = [
  { key: "pix", label: "Pix", hint: "A cobrança chega todo mês para pagar no Pix.", icon: PixIcon },
  { key: "card", label: "Cartão de crédito", hint: "Cobra sozinho todo mês.", icon: CardIcon },
  { key: "boleto", label: "Boleto", hint: "Leva até 3 dias úteis para compensar.", icon: ReceiptIcon },
];

type Form = {
  tradeName: string;
  document: string;
  name: string;
  phone: string;
  email: string;
  password: string;
};

type Errors = Partial<Record<keyof Form | "terms", string>>;

/** Erros da API → campos do formulário (signup e POST /establishments usam nomes diferentes). */
const API_FIELDS: Record<string, keyof Form> = {
  name: "name",
  email: "email",
  password: "password",
  phone: "phone",
  tradeName: "tradeName",
  document: "document",
};

/**
 * Cadastro (AS-01 a AS-07): plano à direita, formulário à esquerda.
 * Ao assinar: cria a conta (já com sessão), registra o aceite dos termos, cria o restaurante em teste por 14 dias,
 * entra nele, guarda a forma de pagamento e segue para a configuração inicial.
 * Conta que já existe sem restaurante (parou no meio) cai aqui só com os dados do restaurante.
 * Cada etapa concluída não se repete se a pessoa tentar de novo depois de um erro.
 */
export function SignUpScreen() {
  const router = useRouter();
  const { isReady, session, signUp, selectEstablishment } = useSession();
  const [form, setForm] = useState<Form>({ tradeName: "", document: "", name: "", phone: "", email: "", password: "" });
  const [terms, setTerms] = useState(false);
  const [method, setMethod] = useState<SubscriptionPaymentMethod>("pix");
  const [testCard, setTestCard] = useState("4242");
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [establishmentId, setEstablishmentId] = useState<string | null>(null);
  const finishing = useRef(false);

  // Quem já tem restaurante não se cadastra de novo.
  useEffect(() => {
    if (isReady && session?.establishmentId && !finishing.current) router.replace("/inicio");
  }, [isReady, router, session]);

  // Conta criada antes, sem restaurante: só falta a parte do restaurante.
  const accountReady = !!session && session.kind === "user";

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate(): Errors {
    const e: Errors = {};
    if (form.tradeName.trim().length < 2) e.tradeName = "Informe o nome do restaurante.";
    if (!isValidDocument(form.document)) e.document = "CPF ou CNPJ inválido. Confira os números.";
    if (!accountReady) {
      if (form.name.trim().length < 2) e.name = "Informe o nome do responsável.";
      if (!isValidEmail(form.email)) e.email = "Informe um e-mail válido.";
      if (form.password.length < 8) e.password = "A senha precisa de pelo menos 8 caracteres.";
    }
    if (!isValidMobile(form.phone)) e.phone = "Informe o WhatsApp com DDD, ex.: (62) 99999-8888.";
    if (!terms) e.terms = "Para assinar, aceite os Termos de Uso e a Política de Privacidade.";
    return e;
  }

  function applyApiError(err: unknown) {
    const apiError = parseApiError(err);
    const fields = apiError.fieldErrors();
    const mapped: Errors = {};
    for (const [key, message] of Object.entries(fields)) {
      const target = API_FIELDS[key];
      if (target) mapped[target] = message;
    }
    setErrors(mapped);
    if (Object.keys(mapped).length === 0) setError(apiError.firstMessage());
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPaymentError(null);
    const found = validate();
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }

    setBusy(true);
    finishing.current = true;
    try {
      // 1. Conta do dono (só na primeira tentativa).
      if (!accountReady) {
        await signUp({ name: form.name.trim(), email: form.email.trim(), password: form.password, phone: toE164(form.phone) });
      }

      // 2. Aceite dos termos (AS-02b). Idempotente.
      await AuthService.grantConsent("terms", CONSENT_VERSION);
      await AuthService.grantConsent("privacy_policy", CONSENT_VERSION);

      // 3. Restaurante em teste por 14 dias (AS-06), uma vez só.
      let id = establishmentId;
      if (!id) {
        const created = await EstablishmentService.create({
          tradeName: form.tradeName.trim(),
          document: onlyDigits(form.document),
          phone: toE164(form.phone),
          segment: "jantinha",
        });
        id = created.id;
        setEstablishmentId(id);
      }

      // 4. Entra no restaurante (tokens novos com as permissões de Admin).
      await selectEstablishment(id);
    } catch (err) {
      finishing.current = false;
      applyApiError(err);
      setBusy(false);
      return;
    }

    // 5. Forma de pagamento (AS-04). Se falhar, a conta já existe: dá para trocar depois em Assinatura.
    try {
      await BillingService.setPaymentMethod(method, method === "card" ? `mock_card_${testCard}` : undefined);
    } catch (err) {
      setPaymentError(parseApiError(err).firstMessage());
      setBusy(false);
      return;
    }

    // AS-07: direto para a configuração inicial.
    router.replace("/configuracao-inicial");
  }

  if (paymentError) {
    return (
      <Shell>
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">Conta criada!</h1>
          <Notice tone="warning">
            Não deu para guardar a forma de pagamento: {paymentError} Você está no teste grátis e pode escolher outra forma em Assinatura.
          </Notice>
          <Button size="lg" onClick={() => router.replace("/configuracao-inicial")}>
            <ArrowRightIcon className="size-5" /> Configurar a casa
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[40px] leading-[1.05]">Assine a Jantix</h1>
          <p className="text-gray-700">14 dias grátis. A primeira cobrança só vem depois do teste, e dá para cancelar quando quiser.</p>
        </div>

        {accountReady && (
          <Notice tone="info">
            Você já tem conta ({session?.email ?? session?.name}). Falta só cadastrar o restaurante.
          </Notice>
        )}
        {error && <Notice tone="error">{error}</Notice>}

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-3 text-lg font-bold">Restaurante</legend>
          <Field label="Nome do restaurante" autoComplete="organization" value={form.tradeName} onChange={(e) => set("tradeName", e.target.value)} error={errors.tradeName} maxLength={120} />
          <Field label="CPF ou CNPJ" inputMode="numeric" value={form.document} onChange={(e) => set("document", maskDocument(e.target.value))} error={errors.document}
            hint="CPF se for pessoa física, CNPJ se tiver empresa." />
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-3 text-lg font-bold">Responsável</legend>
          {!accountReady && (
            <Field label="Nome do responsável" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} error={errors.name} maxLength={120} />
          )}
          <Field label="WhatsApp" type="tel" inputMode="numeric" autoComplete="tel-national" value={form.phone} onChange={(e) => set("phone", maskPhone(e.target.value))}
            error={errors.phone} placeholder="(62) 99999-8888" />
          {!accountReady && (
            <>
              <Field label="E-mail" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} error={errors.email}
                hint="É com ele que você entra na gestão." />
              <Field label="Senha" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} error={errors.password}
                hint="Mínimo de 8 caracteres." />
            </>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-lg font-bold">Forma de pagamento</legend>
          {PROVIDER === "mock" && (
            <Notice tone="warning">Ambiente de teste: o pagamento é simulado e nada é cobrado.</Notice>
          )}
          <div role="radiogroup" aria-label="Forma de pagamento" className="flex flex-col gap-2">
            {METHODS.map((m) => (
              <button key={m.key} type="button" role="radio" aria-checked={method === m.key} onClick={() => setMethod(m.key)}
                className={cn("flex items-center gap-4 rounded-xl p-4 text-left ring-1 ring-inset ring-gray-450", method === m.key ? "bg-signal-100 ring-2 ring-black-800" : "bg-white hover:bg-gray-200")}>
                <m.icon className="size-6 shrink-0" />
                <span>
                  <span className="block font-semibold">{m.label}</span>
                  <span className="block text-sm text-gray-700">{m.hint}</span>
                </span>
              </button>
            ))}
          </div>
          {method === "card" && (
            PROVIDER === "mock" ? (
              <div className="flex flex-col gap-2 rounded-xl bg-gray-200 p-4">
                <label htmlFor="signup-test-card" className="text-sm font-semibold">Cartão de teste: final</label>
                <input id="signup-test-card" inputMode="numeric" maxLength={4} value={testCard} onChange={(e) => setTestCard(e.target.value.replace(/\D/g, ""))}
                  className="h-12 w-32 rounded-xl border border-gray-450 bg-white px-4 font-semibold tracking-widest" />
                <p className="text-sm text-gray-700">Nenhum dado de cartão é pedido no teste. No ar, aqui entra o formulário seguro do gateway.</p>
              </div>
            ) : (
              <Notice tone="info">O cartão é digitado no formulário seguro do gateway de pagamento, que ainda não foi ligado nesta versão.</Notice>
            )
          )}
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={terms} onChange={(e) => { setTerms(e.target.checked); setErrors((x) => ({ ...x, terms: undefined })); }}
              aria-invalid={!!errors.terms || undefined} aria-describedby={errors.terms ? "terms-error" : undefined}
              className="mt-0.5 size-5 shrink-0 accent-black-800" />
            <span>
              Li e aceito os <a href="/termos" target="_blank" rel="noopener" className="font-semibold underline">Termos de Uso</a> e a{" "}
              <a href="/privacidade" target="_blank" rel="noopener" className="font-semibold underline">Política de Privacidade</a>.
            </span>
          </label>
          {errors.terms && <p id="terms-error" className="text-sm text-support-red">{errors.terms}</p>}
        </div>

        <Button type="submit" size="lg" loading={busy} disabled={method === "card" && (PROVIDER !== "mock" || !/^\d{4}$/.test(testCard))}>
          {!busy && <CheckIcon className="size-5" />} Começar o teste grátis
        </Button>

        <p className="border-t border-gray-500 pt-5 text-sm text-gray-700">
          Já tem conta? <Link href="/entrar" className="font-semibold text-black-800 underline">Entrar</Link>
          <br />É funcionário? Use o app no celular e entre com seu PIN.
        </p>
      </form>
    </Shell>
  );
}

/** Formulário à esquerda e o plano (AS-01) na faixa grafite à direita, como no login. */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
      <section className="flex justify-center bg-gray-100 px-6 py-16">
        <div className="flex w-full max-w-[480px] flex-col gap-8">
          <Link href="/" aria-label="Jantix, página inicial" className="self-start">
            <Logo className="h-11 w-auto" />
          </Link>
          {/* No celular, o plano aparece antes do formulário. */}
          <PlanSummary className="lg:hidden" compact />
          {children}
        </div>
      </section>
      <section className="hidden bg-black-800 px-14 text-white lg:block">
        <div className="sticky top-0 flex h-dvh flex-col justify-center">
          <PlanSummary />
        </div>
      </section>
    </main>
  );
}

function PlanSummary({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn(compact ? "rounded-2xl bg-black-800 p-6 text-white" : "max-w-md", className)}>
      <p className="text-sm font-semibold uppercase tracking-wide text-signal-400">{plan.name}</p>
      <p className="mt-2 flex items-baseline gap-1">
        <span className={cn("font-display", compact ? "text-4xl" : "text-6xl")}>{plan.price}</span>
        <span className="text-lg text-gray-550">{plan.period}</span>
      </p>
      <p className="mt-1 text-gray-550">Tudo incluso. 14 dias grátis para testar.</p>
      <ul className={cn("mt-6 flex flex-col gap-3", compact && "hidden sm:flex")}>
        {plan.includes.map((item) => (
          <li key={item} className="flex items-center gap-3">
            <CheckIcon className="size-5 shrink-0 text-signal-400" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
