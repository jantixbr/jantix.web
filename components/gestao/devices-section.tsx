"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";

import { Card } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { Device } from "@/lib/api/types/establishment";
import { DeviceKind } from "@/lib/api/types/session";
import { EstablishmentService } from "@/lib/services/EstablishmentService";
import { FloorService } from "@/lib/services/FloorService";

const KEY = ["establishment", "devices"] as const;

const KIND_LABEL: Record<DeviceKind, string> = {
  station: "TV da estação",
  ready_display: "Painel do cliente",
  shared: "Aparelho do salão ou caixa",
};

function formatDate(iso: string | null) {
  return iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "nunca";
}

/**
 * EQ-19: aparelhos pareados, "Gerar código de pareamento" (6 dígitos, vale 10 min) e "Desligar aparelho".
 * As TVs da churrasqueira e da cozinha são pareadas já ligadas à sua estação (TV-09).
 */
export function DevicesSection() {
  const queryClient = useQueryClient();
  const devices = useQuery({ queryKey: KEY, queryFn: () => EstablishmentService.devices() });
  const stations = useQuery({ queryKey: ["floor", "stations"], queryFn: () => FloorService.stations() });

  const [name, setName] = useState("");
  const [kind, setKind] = useState<DeviceKind>("station");
  const [stationId, setStationId] = useState("");
  const [code, setCode] = useState<Device | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  const create = useMutation({
    mutationFn: () => EstablishmentService.createDevice({ name: name.trim(), kind, stationId: kind === "station" ? stationId || null : null }),
    onSuccess: (device) => {
      setCode(device);
      setName("");
      refresh();
    },
  });
  const newCode = useMutation({
    mutationFn: (id: string) => EstablishmentService.newPairingCode(id),
    onSuccess: (device) => {
      setCode(device);
      refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: (id: string) => EstablishmentService.revokeDevice(id),
    onSuccess: () => {
      setConfirming(null);
      refresh();
    },
  });

  const createError = create.error ? parseApiError(create.error) : null;
  const fields = createError?.fieldErrors() ?? {};
  const actionError = newCode.error ?? revoke.error;
  const stationName = (id: string | null) => stations.data?.items.find((s) => s.id === id)?.name;

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <Card id="aparelhos" aria-labelledby="aparelhos-titulo" className="flex flex-col gap-6">
      <div>
        <h2 id="aparelhos-titulo" className="text-lg font-bold">Aparelhos</h2>
        <p className="text-sm text-gray-700">
          Na TV, abra <strong>/tv</strong> no navegador e digite o código. Cada aparelho é pareado uma vez.
        </p>
      </div>

      {code?.pairingCode && (
        <div role="status" className="flex flex-col items-center gap-2 rounded-2xl bg-black-800 px-6 py-6 text-white">
          <p className="text-sm text-gray-550">Código para &quot;{code.name}&quot;</p>
          <p className="font-display text-5xl tracking-[0.3em] sm:text-6xl">{code.pairingCode}</p>
          <p className="text-sm text-gray-550">Vale até {formatDate(code.pairingExpiresAt)}.</p>
        </div>
      )}

      {devices.error && <Notice tone="error">{parseApiError(devices.error).firstMessage()}</Notice>}
      {actionError && <Notice tone="error">{parseApiError(actionError).firstMessage()}</Notice>}

      <ul className="flex flex-col divide-y divide-gray-300">
        {devices.data?.items.filter((d) => !d.revoked).map((device) => (
          <li key={device.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
            <div>
              <p className="font-semibold">{device.name}</p>
              <p className="text-sm text-gray-700">
                {KIND_LABEL[device.kind]}
                {device.stationId && ` · ${stationName(device.stationId) ?? "estação"}`}
                {" · "}
                {device.paired ? `visto por último ${formatDate(device.lastSeenAt)}` : "aguardando pareamento"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => newCode.mutate(device.id)} loading={newCode.isPending && newCode.variables === device.id}>
                Gerar código de pareamento
              </Button>
              {confirming === device.id ? (
                <>
                  <Button variant="danger" onClick={() => revoke.mutate(device.id)} loading={revoke.isPending}>
                    Confirmar: desligar
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirming(null)}>Voltar</Button>
                </>
              ) : (
                <Button variant="danger" onClick={() => setConfirming(device.id)}>Desligar aparelho</Button>
              )}
            </div>
          </li>
        ))}
        {devices.data && devices.data.items.filter((d) => !d.revoked).length === 0 && (
          <li className="py-3 text-sm text-gray-700">Nenhum aparelho ainda.</li>
        )}
      </ul>

      <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl bg-gray-200 p-5">
        <h3 className="font-bold">Novo aparelho</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Nome" placeholder="TV da churrasqueira" value={name} onChange={(e) => setName(e.target.value)} error={fields.name} required />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="device-kind" className="text-sm font-semibold">Tipo</label>
            <select id="device-kind" value={kind} onChange={(e) => setKind(e.target.value as DeviceKind)} className="h-12 rounded-xl border border-gray-450 bg-white px-3">
              <option value="station">TV da estação</option>
              <option value="ready_display">Painel do cliente</option>
              <option value="shared">Aparelho do salão ou caixa</option>
            </select>
          </div>
          {kind === "station" && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="device-station" className="text-sm font-semibold">Estação</label>
              <select
                id="device-station"
                value={stationId}
                onChange={(e) => setStationId(e.target.value)}
                required
                aria-invalid={!!fields.stationId || undefined}
                className="h-12 rounded-xl border border-gray-450 bg-white px-3"
              >
                <option value="">Escolha</option>
                {stations.data?.items.filter((s) => s.active).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              {fields.stationId && <p className="text-sm text-support-red">{fields.stationId}</p>}
            </div>
          )}
        </div>
        {createError && Object.keys(fields).length === 0 && <Notice tone="error">{createError.firstMessage()}</Notice>}
        <Button type="submit" loading={create.isPending} className="self-start">Criar e gerar código</Button>
      </form>
    </Card>
  );
}
