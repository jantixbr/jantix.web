"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useEffect, useState } from "react";

import { Card } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { EstablishmentService } from "@/lib/services/EstablishmentService";

const KEY = ["establishment", "settings"] as const;

/** EQ-18: minutos de atenção e de atraso nas estações (TV-04) e tempo de cada número no painel (TV-15). */
export function ScreensSettings() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: KEY, queryFn: () => EstablishmentService.settings() });
  const [warn, setWarn] = useState("");
  const [late, setLate] = useState("");
  const [display, setDisplay] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settings.data) {
      setWarn(String(settings.data.stationWarnMinutes));
      setLate(String(settings.data.stationLateMinutes));
      setDisplay(String(settings.data.readyDisplayMinutes));
    }
  }, [settings.data]);

  const save = useMutation({
    mutationFn: () =>
      EstablishmentService.updateSettings({
        stationWarnMinutes: Number(warn),
        stationLateMinutes: Number(late),
        readyDisplayMinutes: Number(display),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(KEY, data);
      setSaved(true);
    },
  });

  const error = save.error ? parseApiError(save.error) : null;
  const fields = error?.fieldErrors() ?? {};
  const localError = Number(late) <= Number(warn) ? "O atraso precisa ser maior que a atenção." : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    if (!localError) save.mutate();
  }

  return (
    <Card aria-labelledby="telas">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div>
          <h2 id="telas" className="text-lg font-bold">Telas grandes</h2>
          <p className="text-sm text-gray-700">O tempo do pedido fica amarelo na atenção e o card ganha borda vermelha no atraso.</p>
        </div>
        {settings.error && <Notice tone="error">{parseApiError(settings.error).firstMessage()}</Notice>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Atenção (min)" type="number" min={1} max={120} value={warn} onChange={(e) => setWarn(e.target.value)} error={fields.stationWarnMinutes} />
          <Field label="Atraso (min)" type="number" min={2} max={180} value={late} onChange={(e) => setLate(e.target.value)} error={fields.stationLateMinutes ?? localError} />
          <Field label="Número no painel (min)" type="number" min={1} max={60} value={display} onChange={(e) => setDisplay(e.target.value)} error={fields.readyDisplayMinutes} hint="Depois disso, sai do painel." />
        </div>
        {error && Object.keys(fields).length === 0 && <Notice tone="error">{error.firstMessage()}</Notice>}
        {saved && <Notice tone="success">Salvo. As telas usam os novos tempos na próxima atualização.</Notice>}
        <Button type="submit" loading={save.isPending} disabled={!settings.data} className="self-start">
          Salvar
        </Button>
      </form>
    </Card>
  );
}
