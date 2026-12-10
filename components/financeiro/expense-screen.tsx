"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useMemo, useState } from "react";

import { Toggle } from "@/components/caixa/shared";
import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ArrowLeftIcon, CheckIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { EXPENSE_KEYS, FINANCE_PAYMENT_LABELS, FinancePaymentMethod } from "@/lib/api/types/finance";
import { addDays, businessToday, formatMoney, parseMoney } from "@/lib/money";
import { FinanceService } from "@/lib/services/FinanceService";
import { cn } from "@/lib/utils";

import { financeKeys } from "./finance-screen";

const METHODS: FinancePaymentMethod[] = ["pix", "cash_drawer", "cash", "debit", "credit", "boleto"];

/**
 * Lançar despesa (FN-10 a FN-15): valor em destaque, tipo em botões (os 8 tipos), descrição, data e forma de
 * pagamento ("Dinheiro do caixa" sai do turno aberto), "Repetir todo mês" e as últimas despesas ao lado.
 */
export function ExpenseScreen() {
  const queryClient = useQueryClient();
  const today = businessToday();
  const categories = useQuery({ queryKey: financeKeys.categories, queryFn: () => FinanceService.categories(), staleTime: 300_000 });
  const recent = useQuery({ queryKey: [...financeKeys.entries, "recent"], queryFn: () => FinanceService.entries(addDays(today, -30), today, "expense") });

  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<FinancePaymentMethod>("pix");
  const [paid, setPaid] = useState(true);
  const [repeat, setRepeat] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  // Os 8 tipos na ordem da tela; categorias extras que a casa criou vêm depois.
  const types = useMemo(() => {
    const expense = (categories.data?.items ?? []).filter((c) => c.type === "expense" && c.active);
    const rank = (key: string | null) => (key && EXPENSE_KEYS.includes(key as never) ? EXPENSE_KEYS.indexOf(key as never) : 99);
    return expense.sort((a, b) => rank(a.systemKey) - rank(b.systemKey) || a.name.localeCompare(b.name, "pt-BR"));
  }, [categories.data]);

  const cents = parseMoney(amount) ?? 0;
  const category = types.find((c) => c.id === categoryId);

  const save = useMutation({
    mutationFn: async () => {
      const text = description.trim() || category?.name || "Despesa";
      const entry = await FinanceService.createEntry({
        type: "expense",
        categoryId,
        description: text,
        amountCents: cents,
        competenceDate: date,
        dueDate: paid ? null : date,
        paid,
        paymentMethod: paid ? method : null,
      });
      if (repeat) {
        await FinanceService.createRecurring({ categoryId, description: text, amountCents: cents, dayOfMonth: Math.min(Number(date.slice(8, 10)), 28) });
      }
      return entry;
    },
    onSuccess: (entry) => {
      queryClient.invalidateQueries({ queryKey: ["finance"] });
      queryClient.invalidateQueries({ queryKey: ["cash"] });
      setSaved(`${entry.description}: ${formatMoney(entry.amountCents)} lançada${repeat ? ", e vai se repetir todo mês" : ""}.`);
      setAmount("");
      setDescription("");
      setRepeat(false);
    },
  });

  const error = save.error ? parseApiError(save.error) : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(null);
    save.mutate();
  }

  return (
    <>
      <PageHeader
        title="Lançar despesa"
        actions={
          <Link href="/financeiro" className="inline-flex h-12 items-center gap-2 rounded-xl px-4 font-semibold hover:bg-gray-200">
            <ArrowLeftIcon className="size-5" /> Financeiro
          </Link>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <form onSubmit={submit}>
          <Card className="flex flex-col gap-6">
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-gray-200 py-8">
              <label htmlFor="amount" className="text-sm font-semibold text-gray-700">Valor</label>
              <div className="flex items-baseline gap-3">
                <span className="font-display text-3xl text-gray-700">R$</span>
                <input id="amount" inputMode="decimal" autoFocus value={amount} placeholder="0,00"
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d,.]/g, ""))}
                  className="w-48 min-w-0 bg-transparent font-display text-5xl sm:w-72 sm:text-6xl tabular-nums placeholder:text-gray-450 focus:outline-none" />
              </div>
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Tipo de despesa</legend>
              <div role="radiogroup" aria-label="Tipo de despesa" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {types.map((c) => (
                  <button key={c.id} type="button" role="radio" aria-checked={categoryId === c.id} onClick={() => setCategoryId(c.id)}
                    className={cn("h-14 rounded-xl px-2 text-sm font-semibold ring-1 ring-inset ring-gray-450",
                      categoryId === c.id ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200")}>
                    {c.name}
                  </button>
                ))}
              </div>
              {categories.error && <Notice tone="error" className="mt-2">{parseApiError(categories.error).firstMessage()}</Notice>}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
              <Field label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={160} placeholder={category ? category.name : "Ex.: conta de luz de novembro"} />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="expense-date" className="text-sm font-semibold">Data</label>
                <input id="expense-date" type="date" value={date} onChange={(e) => setDate(e.target.value)}
                  className="h-12 rounded-xl border border-gray-450 bg-white px-4 focus:border-black-800 focus:outline-none" />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">Forma de pagamento</span>
                <span className="flex items-center gap-2 text-sm">
                  <Toggle checked={!paid} onChange={(v) => setPaid(!v)} label="Ainda não paguei" /> Ainda não paguei
                </span>
              </div>
              {paid && (
                <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
                  {METHODS.map((m) => (
                    <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
                      className={cn("h-12 rounded-xl px-2 text-sm font-semibold leading-tight ring-1 ring-inset ring-gray-450",
                        method === m ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200")}>
                      {FINANCE_PAYMENT_LABELS[m]}
                    </button>
                  ))}
                </div>
              )}
              {paid && method === "cash_drawer" && <p className="text-sm text-gray-700">Sai da gaveta do caixa: precisa de turno aberto e entra como saída no turno.</p>}
            </div>

            <label className="flex items-center justify-between gap-3 rounded-xl bg-gray-200 p-4 font-semibold">
              <span>
                Repetir todo mês
                <span className="block text-sm font-normal text-gray-700">Para despesas fixas, como o aluguel. Lança sozinho no mesmo dia de cada mês.</span>
              </span>
              <Toggle checked={repeat} onChange={setRepeat} label="Repetir todo mês" />
            </label>

            {error && <Notice tone="error">{error.firstMessage()}</Notice>}
            {saved && <Notice tone="success">{saved}</Notice>}
            <Button type="submit" size="lg" loading={save.isPending} disabled={cents <= 0 || !categoryId} className="self-end">
              {!save.isPending && <CheckIcon className="size-5" />} Lançar despesa
            </Button>
          </Card>
        </form>

        <Card className="p-0">
          <div className="flex items-center justify-between p-5 pb-3">
            <h2 className="font-display text-xl">Últimas despesas</h2>
            <Link href="/financeiro" className="text-sm font-semibold underline">Ver todas</Link>
          </div>
          <ul>
            {[...(recent.data?.items ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 border-t border-gray-400 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{e.description}</p>
                  <p className="text-xs text-gray-700">
                    {e.competenceDate.split("-").reverse().slice(0, 2).join("/")} · {e.categoryName}
                    {e.status === "pending" && " · a pagar"}
                  </p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-support-red">− {formatMoney(e.amountCents)}</span>
              </li>
            ))}
            {recent.data?.items.length === 0 && <li className="border-t border-gray-400 px-5 py-6 text-sm text-gray-700">Nenhuma despesa nos últimos 30 dias.</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
