"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { ArrowLeftIcon, CheckIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { StaffMember, StaffStatus, STATUS_LABELS } from "@/lib/api/types/staff";
import { StaffService } from "@/lib/services/StaffService";
import { cn } from "@/lib/utils";

import { formatPhone, staffKeys } from "./staff-screen";

/** EQ-06: cada função com o que a pessoa vê. */
export const ROLES: { role: string; label: string; description: string }[] = [
  { role: "admin", label: "Admin", description: "Vê e mexe em tudo: caixa, cardápio, estoque, financeiro e equipe." },
  { role: "cashier", label: "Caixa", description: "Abre o turno, recebe as comandas, dá troco e faz sangria." },
  { role: "waiter", label: "Garçom", description: "Abre comandas e lança pedidos pelo celular." },
  { role: "grill", label: "Churrasqueiro", description: "Vê a fila da churrasqueira, o estoque e a produção dos espetinhos." },
  { role: "cook", label: "Cozinheiro", description: "Vê a fila da cozinha, pesa o prato e cuida do estoque." },
  { role: "cleaning", label: "Limpeza", description: "Vê a lista de compras para ir ao mercado." },
];

/** "(62) 99999-8888" → "+5562999998888"; vazio → null. */
export function toE164(text: string) {
  const digits = text.replace(/\D/g, "");
  if (!digits) return null;
  return digits.startsWith("55") && digits.length >= 12 ? `+${digits}` : `+55${digits}`;
}

/**
 * Novo funcionário e edição (EQ-05 a EQ-10): nome, WhatsApp, função em cartões e PIN de 4 números gerado pelo servidor
 * ("Gerar outro"). O PIN aparece na tela para o dono passar à pessoa (sem envio pelo WhatsApp no MVP).
 */
export function StaffForm({ memberId }: { memberId?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const staff = useQuery({ queryKey: staffKeys.list, queryFn: () => StaffService.list(), enabled: !!memberId });
  const member = staff.data?.items.find((m) => m.id === memberId);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("waiter");
  const [status, setStatus] = useState<StaffStatus>("active");
  const [pin, setPin] = useState<string | null>(null);
  const [created, setCreated] = useState<{ member: StaffMember; pin: string | null } | null>(null);

  useEffect(() => {
    if (!member) return;
    setName(member.name);
    setPhone(member.phone ? formatPhone(member.phone) : "");
    setRole(member.roles[0] ?? "waiter");
    setStatus(member.status);
  }, [member]);

  const suggest = useMutation({ mutationFn: () => StaffService.suggestPin(), onSuccess: (r) => setPin(r.pin) });

  // Novo funcionário já nasce com um PIN sugerido (EQ-07).
  useEffect(() => {
    if (!memberId && pin === null && suggest.isIdle) suggest.mutate();
  }, [memberId, pin, suggest]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name: name.trim(), phone: toE164(phone), roles: [role] };
      if (!memberId) return { member: await StaffService.create({ ...payload, pin }), pin };
      let saved = await StaffService.update(memberId, { ...payload, status });
      if (pin) saved = await StaffService.setPin(memberId, pin);
      return { member: saved, pin };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      if (memberId && !result.pin) {
        router.push("/equipe");
        return;
      }
      setCreated(result);
    },
  });

  const error = save.error ? parseApiError(save.error) : null;
  const fields = error?.fieldErrors() ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  if (created) {
    return (
      <>
        <PageHeader title={memberId ? "PIN novo" : "Funcionário na equipe"} />
        <Card className="flex max-w-xl flex-col items-center gap-4 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-support-green/10 text-support-green"><CheckIcon className="size-7" /></span>
          <p className="text-lg">Passe o PIN para <strong>{created.member.name}</strong>. É com ele que a pessoa entra no celular ou no caixa.</p>
          {created.pin && <p className="font-display text-5xl tracking-[0.3em] sm:text-6xl" aria-label={`PIN ${created.pin.split("").join(" ")}`}>{created.pin}</p>}
          <p className="text-sm text-gray-700">O PIN não aparece de novo. Se a pessoa esquecer, gere outro na edição.</p>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => { setCreated(null); setPin(null); setName(""); setPhone(""); suggest.reset(); }}>Adicionar outro</Button>
            <Button onClick={() => router.push("/equipe")}>Voltar à equipe</Button>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={memberId ? "Editar funcionário" : "Novo funcionário"}
        actions={
          <Link href="/equipe" className="inline-flex h-12 items-center gap-2 rounded-xl px-4 font-semibold hover:bg-gray-200">
            <ArrowLeftIcon className="size-5" /> Equipe
          </Link>
        }
      />
      {memberId && staff.isSuccess && !member && <Notice tone="error">Funcionário não encontrado.</Notice>}

      <form onSubmit={submit} className="flex max-w-3xl flex-col gap-6">
        <Card className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" hint="É o que aparece na tela de entrada do app." value={name} onChange={(e) => setName(e.target.value)} maxLength={120} error={fields.name} autoFocus={!memberId} />
          <Field label="WhatsApp" type="tel" placeholder="(62) 99999-8888" value={phone} onChange={(e) => setPhone(e.target.value)} error={fields.phone} />
        </Card>

        <Card>
          <h2 className="mb-4 font-display text-xl">Função</h2>
          <div role="radiogroup" aria-label="Função" className="grid gap-3 sm:grid-cols-3">
            {ROLES.map((r) => (
              <button key={r.role} type="button" role="radio" aria-checked={role === r.role} onClick={() => setRole(r.role)}
                className={cn("flex flex-col items-start gap-1 rounded-xl p-4 text-left ring-1 ring-inset ring-gray-450",
                  role === r.role ? "bg-signal-100 ring-2 ring-black-800" : "bg-white hover:bg-gray-200")}>
                <span className="font-semibold">{r.label}</span>
                <span className="text-sm text-gray-700">{r.description}</span>
              </button>
            ))}
          </div>
          {fields.roles && <p className="mt-2 text-sm text-support-red">{fields.roles}</p>}
        </Card>

        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl">PIN de acesso</h2>
            <p className="text-sm text-gray-700">
              {memberId ? (member?.hasPin ? "Já tem PIN. Gere um novo só se a pessoa esqueceu." : "Ainda não tem PIN.") : "4 números, sem repetir o de outra pessoa."}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {pin && <span className="font-display text-4xl tracking-[0.25em]">{pin}</span>}
            <Button type="button" variant="secondary" loading={suggest.isPending} onClick={() => suggest.mutate()}>
              {pin ? "Gerar outro" : "Gerar PIN novo"}
            </Button>
          </div>
          {suggest.error && <Notice tone="error" className="w-full">{parseApiError(suggest.error).firstMessage()}</Notice>}
        </Card>

        {memberId && (
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl">Situação</h2>
              <p className="text-sm text-gray-700">Folga não bloqueia o PIN. Inativo bloqueia na hora, sem apagar o que a pessoa lançou.</p>
            </div>
            <div role="radiogroup" aria-label="Situação" className="inline-flex rounded-xl bg-gray-200 p-1">
              {(["active", "day_off", "inactive"] as StaffStatus[]).map((s) => (
                <button key={s} type="button" role="radio" aria-checked={status === s} onClick={() => setStatus(s)}
                  className={cn("rounded-lg px-4 py-2 text-sm font-semibold", status === s ? "bg-black-800 text-white" : "hover:bg-white")}>
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
          </Card>
        )}

        {error && Object.keys(fields).length === 0 && <Notice tone="error">{error.firstMessage()}</Notice>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => router.push("/equipe")}>Cancelar</Button>
          <Button type="submit" size="lg" loading={save.isPending} disabled={!name.trim() || (!memberId && !pin)}>
            {!save.isPending && <CheckIcon className="size-5" />} {memberId ? "Salvar" : "Adicionar à equipe"}
          </Button>
        </div>
      </form>
    </>
  );
}
