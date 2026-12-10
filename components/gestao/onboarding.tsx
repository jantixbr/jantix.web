"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { MoneyField } from "@/components/caixa/shared";
import { ROLES, toE164 } from "@/components/equipe/staff-form";
import { initials, staffKeys } from "@/components/equipe/staff-screen";
import { QtyField, stockKeys } from "@/components/estoque/shared";
import { Card, PageHeader } from "@/components/gestao/app-shell";
import { roleLabel } from "@/components/gestao/pin-panel";
import { ComandasSettings, RestaurantSettings } from "@/components/gestao/restaurant-settings";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ArrowLeftIcon, CheckIcon, PlusIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { UNIT_LABELS } from "@/lib/api/types/stock";
import { moneyInput, parseMoney } from "@/lib/money";
import { formatQty, parseQty } from "@/lib/quantity";
import { EstablishmentService } from "@/lib/services/EstablishmentService";
import { MenuService } from "@/lib/services/MenuService";
import { MeService } from "@/lib/services/MeService";
import { StaffService } from "@/lib/services/StaffService";
import { StockService } from "@/lib/services/StockService";
import { cn } from "@/lib/utils";

const STEPS = ["Dados do restaurante", "Comandas", "Cardápio e preços", "Estoque inicial", "Equipe"];

/**
 * Assistente de configuração (AS-08 a AS-12): 5 passos com o progresso à vista. O passo fica salvo no servidor,
 * dá para voltar, sair e continuar depois; todos menos "Dados do restaurante" podem ser pulados.
 */
export function Onboarding() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => MeService.get() });
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    if (step === null && me.data) setStep(me.data.onboarding?.step ?? 1);
  }, [me.data, step]);

  const remember = useMutation({
    mutationFn: (payload: { step?: number; completed?: boolean }) => EstablishmentService.onboarding(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me"] }),
  });

  function go(next: number) {
    setStep(next);
    remember.mutate({ step: next });
    window.scrollTo({ top: 0 });
  }

  async function finish() {
    await remember.mutateAsync({ step: 5, completed: true });
    router.push("/inicio");
  }

  if (step === null) return <p className="text-gray-700">Carregando…</p>;

  const next = () => (step < 5 ? go(step + 1) : finish());

  return (
    <>
      <PageHeader
        title="Configuração inicial"
        description="Cinco passos para deixar a casa pronta. Dá para sair e continuar depois de onde parou."
        actions={<Link href="/inicio" className="inline-flex h-12 items-center rounded-xl px-4 font-semibold hover:bg-gray-200">Continuar depois</Link>}
      />

      <ol className="mb-8 grid max-w-4xl grid-cols-5 gap-1 sm:gap-2" aria-label="Passos">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const state = n < step ? "done" : n === step ? "current" : "todo";
          return (
            <li key={label}>
              <button type="button" onClick={() => go(n)} aria-current={state === "current" ? "step" : undefined}
                className="flex w-full flex-col gap-2 text-left">
                <span className={cn("h-1.5 rounded-full", state === "todo" ? "bg-gray-450" : "bg-black-800")} />
                <span className={cn("text-xs sm:text-sm", state === "current" ? "font-bold" : "text-gray-700")}>
                  {state === "done" && <CheckIcon className="mr-1 inline size-3.5 text-support-green" />}
                  {n}.<span className={cn(state !== "current" && "max-sm:sr-only")}> {label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="max-w-4xl">
        {step === 1 && <RestaurantSettings submitLabel="Salvar e continuar" onSaved={next} />}
        {step === 2 && <ComandasSettings submitLabel="Salvar e continuar" onSaved={next} />}
        {step === 3 && <MenuStep onDone={next} />}
        {step === 4 && <StockStep onDone={next} />}
        {step === 5 && <TeamStep onDone={finish} finishing={remember.isPending} />}

        <div className="mt-6 flex items-center justify-between">
          {step > 1 ? (
            <Button variant="ghost" onClick={() => go(step - 1)}><ArrowLeftIcon className="size-4" /> Voltar</Button>
          ) : <span />}
          {step > 1 && (
            <Button variant="ghost" onClick={next}>{step < 5 ? "Pular este passo" : "Pular e concluir"}</Button>
          )}
        </div>
      </div>
    </>
  );
}

/** Passo 3: preço de cada item do cardápio modelo (o quilo do prato à parte). */
function MenuStep({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const menu = useQuery({ queryKey: ["menu"], queryFn: () => MenuService.get() });
  const [prices, setPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!menu.data) return;
    const initial: Record<string, string> = {};
    for (const p of menu.data.categories.flatMap((c) => c.products)) {
      const cents = p.saleType === "weight" ? p.pricePerKgCents : p.priceCents;
      initial[p.id] = cents ? moneyInput(cents) : "";
    }
    setPrices(initial);
  }, [menu.data]);

  const save = useMutation({
    mutationFn: async () => {
      const products = menu.data?.categories.flatMap((c) => c.products) ?? [];
      for (const p of products) {
        const cents = parseMoney(prices[p.id] ?? "");
        const current = p.saleType === "weight" ? p.pricePerKgCents : p.priceCents;
        if (cents === null || cents === current) continue;
        if (p.saleType === "weight") await MenuService.setPricePerKg(p.id, cents);
        else await MenuService.setPrice(p.id, cents);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu"] });
      onDone();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={submit}>
      <Card className="flex flex-col gap-5">
        <div>
          <h2 className="font-display text-xl">Cardápio e preços</h2>
          <p className="text-sm text-gray-700">
            O cardápio modelo de jantinha já está aqui. Ajuste os preços da sua casa; itens novos, receitas e opções ficam no{" "}
            <a href="/cardapio" className="font-semibold underline">Cardápio</a>.
          </p>
        </div>
        {menu.error && <Notice tone="error">{parseApiError(menu.error).firstMessage()}</Notice>}
        {(menu.data?.categories ?? []).filter((c) => c.products.length > 0).map((category) => (
          <fieldset key={category.id} className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-bold uppercase tracking-wide text-gray-700">{category.name}</legend>
            {category.products.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4 border-b border-gray-400 pb-2 last:border-0">
                <span className="font-semibold">{p.name}{p.saleType === "weight" && <span className="font-normal text-gray-700"> (por quilo)</span>}</span>
                <MoneyField id={`price-${p.id}`} label={`Preço de ${p.name}`} value={prices[p.id] ?? ""} onChange={(v) => setPrices((prev) => ({ ...prev, [p.id]: v }))}
                  className="w-40 [&>label]:sr-only" />
              </div>
            ))}
          </fieldset>
        ))}
        {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
        <Button type="submit" loading={save.isPending} disabled={!menu.data} className="self-end">
          {!save.isPending && <CheckIcon className="size-4" />} Salvar e continuar
        </Button>
      </Card>
    </form>
  );
}

/** Passo 4: quanto tem agora de cada insumo (vira uma contagem, que ajusta o saldo). */
function StockStep({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const items = useQuery({ queryKey: stockKeys.items, queryFn: () => StockService.items() });
  const [counts, setCounts] = useState<Record<string, string>>({});
  const filled = useMemo(
    () => Object.entries(counts).flatMap(([id, text]) => (parseQty(text) !== null && parseQty(text)! >= 0 ? [{ stockItemId: id, countedQuantity: parseQty(text)! }] : [])),
    [counts],
  );

  const save = useMutation({
    mutationFn: () => (filled.length > 0 ? StockService.count(filled, "Estoque inicial") : Promise.resolve(null)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock"] });
      onDone();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <form onSubmit={submit}>
      <Card className="flex flex-col gap-5">
        <div>
          <h2 className="font-display text-xl">Estoque inicial</h2>
          <p className="text-sm text-gray-700">Quanto tem hoje de cada item. Deixe em branco o que não quiser controlar agora.</p>
        </div>
        {items.error && <Notice tone="error">{parseApiError(items.error).firstMessage()}</Notice>}
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {(items.data?.items ?? []).map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">
                {item.name}
                {item.currentQuantity > 0 && <span className="block text-xs font-normal text-gray-700">Hoje: {formatQty(item.currentQuantity, item.unit)}</span>}
              </span>
              <QtyField id={`count-${item.id}`} label={`Quantidade de ${item.name}`} value={counts[item.id] ?? ""} unit={UNIT_LABELS[item.unit]}
                onChange={(v) => setCounts((prev) => ({ ...prev, [item.id]: v }))} className="w-36 [&>label]:sr-only" />
            </div>
          ))}
        </div>
        {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
        <Button type="submit" loading={save.isPending} className="self-end">
          {!save.isPending && <CheckIcon className="size-4" />} Salvar e continuar
        </Button>
      </Card>
    </form>
  );
}

/** Passo 5: quem trabalha na casa, cada um com o seu PIN (EQ-07). */
function TeamStep({ onDone, finishing }: { onDone: () => void; finishing: boolean }) {
  const queryClient = useQueryClient();
  const staff = useQuery({ queryKey: staffKeys.list, queryFn: () => StaffService.list() });
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("waiter");
  const [pins, setPins] = useState<Record<string, string>>({});

  const add = useMutation({
    mutationFn: async () => {
      const { pin } = await StaffService.suggestPin();
      const member = await StaffService.create({ name: name.trim(), phone: toE164(phone), roles: [role], pin });
      return { member, pin };
    },
    onSuccess: ({ member, pin }) => {
      setPins((prev) => ({ ...prev, [member.id]: pin }));
      setName("");
      setPhone("");
      queryClient.invalidateQueries({ queryKey: ["staff"] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    add.mutate();
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit}>
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-xl">Equipe</h2>
            <p className="text-sm text-gray-700">Cada pessoa entra no celular ou no caixa com o próprio PIN. Anote e passe para ela.</p>
          </div>
          <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_200px_auto]">
            <Field label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
            <Field label="WhatsApp" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(62) 99999-8888" />
            <SelectField label="Função" value={role} onChange={setRole}>
              {ROLES.map((r) => <option key={r.role} value={r.role}>{r.label}</option>)}
            </SelectField>
            <Button type="submit" size="lg" loading={add.isPending} disabled={!name.trim()}>
              {!add.isPending && <PlusIcon className="size-4" />} Adicionar
            </Button>
          </div>
          {add.error && <Notice tone="error">{parseApiError(add.error).firstMessage()}</Notice>}
        </Card>
      </form>

      <Card className="p-0">
        <ul>
          {(staff.data?.items ?? []).filter((m) => m.status !== "inactive").map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-4 border-b border-gray-400 px-5 py-3 last:border-0">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-gray-200 text-sm font-bold">{initials(m.name)}</span>
                <div>
                  <p className="font-semibold">{m.name}</p>
                  <p className="text-sm text-gray-700">{roleLabel(m.roles)}</p>
                </div>
              </div>
              {pins[m.id] ? (
                <span className="text-sm">PIN <strong className="font-display text-2xl tracking-[0.2em]">{pins[m.id]}</strong></span>
              ) : (
                <span className="text-sm text-gray-700">{m.hasPin ? "Tem PIN" : m.hasAccount ? "Entra com e-mail" : "Sem PIN"}</span>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Button size="lg" loading={finishing} onClick={onDone} className="self-end">
        {!finishing && <CheckIcon className="size-5" />} Concluir configuração
      </Button>
      <p className="-mt-3 self-end text-sm text-gray-700">Dá para mudar cardápio, estoque e equipe a qualquer hora pelo menu.</p>
    </div>
  );
}
