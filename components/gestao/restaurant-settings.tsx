"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { Card } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { CheckIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { OpeningHoursDay } from "@/lib/api/types/establishment";
import { EstablishmentService } from "@/lib/services/EstablishmentService";
import { FloorService } from "@/lib/services/FloorService";
import { cn } from "@/lib/utils";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const SETTINGS = ["establishment", "settings"] as const;

type DayRow = { open: boolean; opens: string; closes: string };

function toRows(hours: OpeningHoursDay[]): DayRow[] {
  return DAYS.map((_, day) => {
    const found = hours.find((h) => h.day === day);
    return found ? { open: true, opens: found.opens, closes: found.closes } : { open: false, opens: "18:00", closes: "00:00" };
  });
}

/**
 * Restaurante (EQ-11): nome, CNPJ ou CPF, horário de funcionamento e hora de virada do dia operacional (RG-29).
 * Também é o passo 1 do assistente (AS-08).
 */
export function RestaurantSettings({ onSaved, submitLabel = "Salvar" }: { onSaved?: () => void; submitLabel?: string }) {
  const queryClient = useQueryClient();
  const establishment = useQuery({ queryKey: ["establishment"], queryFn: () => EstablishmentService.current() });
  const settings = useQuery({ queryKey: SETTINGS, queryFn: () => EstablishmentService.settings() });

  const [name, setName] = useState("");
  const [document, setDocument] = useState("");
  const [rows, setRows] = useState<DayRow[]>(toRows([]));
  const [cutoff, setCutoff] = useState("06:00");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!establishment.data) return;
    setName(establishment.data.tradeName);
    setDocument(establishment.data.document ?? "");
  }, [establishment.data]);

  useEffect(() => {
    if (!settings.data) return;
    setRows(toRows(settings.data.openingHours));
    setCutoff(settings.data.businessDayCutoff);
  }, [settings.data]);

  const save = useMutation({
    mutationFn: async () => {
      const digits = document.replace(/\D/g, "");
      await EstablishmentService.update({ tradeName: name.trim(), document: digits || null });
      return EstablishmentService.updateSettings({
        businessDayCutoff: cutoff,
        openingHours: rows.flatMap((r, day) => (r.open ? [{ day, opens: r.opens, closes: r.closes }] : [])),
      });
    },
    onSuccess: (data) => {
      queryClient.setQueryData(SETTINGS, data);
      queryClient.invalidateQueries({ queryKey: ["establishment"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      setSaved(true);
      onSaved?.();
    },
  });

  const error = save.error ? parseApiError(save.error) : null;
  const fields = error?.fieldErrors() ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    save.mutate();
  }

  function setRow(day: number, patch: Partial<DayRow>) {
    setRows((prev) => prev.map((r, i) => (i === day ? { ...r, ...patch } : r)));
  }

  return (
    <form onSubmit={submit}>
      <Card className="flex flex-col gap-5">
        <h2 className="font-display text-xl">Restaurante</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} error={fields.tradeName} />
          <Field label="CNPJ ou CPF" inputMode="numeric" value={document} onChange={(e) => setDocument(e.target.value)} error={fields.document} hint="Só os números." />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">Horário de funcionamento</legend>
          {rows.map((row, day) => (
            <div key={day} className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-4 gap-y-2 sm:grid-cols-[140px_auto_1fr]">
              <label className="flex items-center gap-2.5 font-semibold">
                <input type="checkbox" checked={row.open} onChange={(e) => setRow(day, { open: e.target.checked })} className="size-5 accent-black-800" />
                {DAYS[day]}
              </label>
              {row.open ? (
                <div className="flex items-center gap-2 text-sm">
                  <input type="time" aria-label={`${DAYS[day]}: abre`} value={row.opens} onChange={(e) => setRow(day, { opens: e.target.value })}
                    className="h-10 rounded-lg border border-gray-450 bg-white px-2" />
                  às
                  <input type="time" aria-label={`${DAYS[day]}: fecha`} value={row.closes} onChange={(e) => setRow(day, { closes: e.target.value })}
                    className="h-10 rounded-lg border border-gray-450 bg-white px-2" />
                </div>
              ) : (
                <span className="text-sm text-gray-700">Fechado</span>
              )}
              <span className="hidden sm:block" />
            </div>
          ))}
          {fields.openingHours && <p className="text-sm text-support-red">{fields.openingHours}</p>}
        </fieldset>

        <div className="flex items-center justify-between gap-4 border-t border-gray-300 pt-4">
          <div>
            <p className="font-semibold">Virada do dia</p>
            <p className="text-sm text-gray-700">Sem caixa aberto, o que acontece antes desta hora conta no dia anterior. A noite que passa da meia-noite fica no mesmo dia.</p>
          </div>
          <input type="time" aria-label="Hora de virada do dia" value={cutoff} onChange={(e) => setCutoff(e.target.value)}
            className="h-12 rounded-xl border border-gray-450 bg-white px-3 font-semibold" />
        </div>

        {error && Object.keys(fields).length === 0 && <Notice tone="error">{error.firstMessage()}</Notice>}
        {saved && !onSaved && <Notice tone="success">Dados do restaurante salvos.</Notice>}
        <Button type="submit" loading={save.isPending} disabled={!name.trim() || !settings.data} className="self-end">
          {!save.isPending && <CheckIcon className="size-4" />} {submitLabel}
        </Button>
      </Card>
    </form>
  );
}

/**
 * Comandas (AS-09, AS-10, EQ-14): número inicial e total, com a prévia dos números. Diminuir não apaga histórico:
 * as que sobram ficam inativas. Também é o passo 2 do assistente.
 */
export function ComandasSettings({ onSaved, submitLabel = "Salvar comandas" }: { onSaved?: () => void; submitLabel?: string }) {
  const queryClient = useQueryClient();
  const layout = useQuery({ queryKey: ["floor", "comandas", "layout"], queryFn: () => FloorService.comandaLayout() });
  const [start, setStart] = useState(1);
  const [total, setTotal] = useState(50);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!layout.data || layout.data.total === 0) return;
    setStart(layout.data.start);
    setTotal(layout.data.total);
  }, [layout.data]);

  const save = useMutation({
    mutationFn: () => FloorService.setComandaLayout(start, total),
    onSuccess: (data) => {
      queryClient.setQueryData(["floor", "comandas", "layout"], data);
      queryClient.invalidateQueries({ queryKey: ["floor"] });
      setSaved(true);
      onSaved?.();
    },
  });

  const preview = useMemo(() => {
    const numbers = Array.from({ length: Math.min(total, 24) }, (_, i) => start + i);
    return { numbers, more: total - numbers.length };
  }, [start, total]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    save.mutate();
  }

  const clamp = (n: number) => Math.max(1, Math.min(1000, n));

  return (
    <form onSubmit={submit}>
      <Card className="flex flex-col gap-5">
        <div>
          <h2 className="font-display text-xl">Comandas</h2>
          <p className="text-sm text-gray-700">Quantas comandas a casa tem. Diminuir depois não apaga o histórico das contas.</p>
        </div>
        <div className="flex flex-wrap items-end gap-8">
          <div className="flex flex-col gap-1.5">
            <span id="total-label" className="text-sm font-semibold">Total de comandas</span>
            <div className="flex items-center gap-2" aria-labelledby="total-label">
              <button type="button" onClick={() => setTotal((t) => clamp(t - 5))} aria-label="Menos 5" className="flex size-12 items-center justify-center rounded-xl bg-white ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
                <MinusIcon className="size-5" />
              </button>
              <input aria-labelledby="total-label" inputMode="numeric" value={total} onChange={(e) => setTotal(clamp(Number(e.target.value.replace(/\D/g, "")) || 1))}
                className="h-12 w-24 rounded-xl border border-gray-450 bg-white text-center font-display text-2xl" />
              <button type="button" onClick={() => setTotal((t) => clamp(t + 5))} aria-label="Mais 5" className="flex size-12 items-center justify-center rounded-xl bg-white ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
                <PlusIcon className="size-5" />
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="start" className="text-sm font-semibold">Começa no número</label>
            <input id="start" inputMode="numeric" value={start} onChange={(e) => setStart(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))}
              className="h-12 w-28 rounded-xl border border-gray-450 bg-white text-center font-display text-2xl" />
          </div>
          <p className="pb-3 text-gray-700">De {start} a {start + total - 1}</p>
        </div>

        <div className="flex flex-wrap gap-1.5" aria-label="Prévia dos números">
          {preview.numbers.map((n) => (
            <span key={n} className="flex h-10 min-w-12 items-center justify-center rounded-lg bg-white px-2 font-semibold tabular-nums ring-1 ring-inset ring-gray-450">{n}</span>
          ))}
          {preview.more > 0 && <span className={cn("flex h-10 items-center px-2 text-sm text-gray-700")}>e mais {preview.more}</span>}
        </div>

        {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
        {saved && !onSaved && <Notice tone="success">Comandas de {start} a {start + total - 1}.</Notice>}
        <Button type="submit" loading={save.isPending} className="self-end">
          {!save.isPending && <CheckIcon className="size-4" />} {submitLabel}
        </Button>
      </Card>
    </form>
  );
}
