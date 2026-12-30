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
import { PayFrequency } from "@/lib/api/types/workforce";
import { moneyInput, parseMoney } from "@/lib/money";
import { StaffService } from "@/lib/services/StaffService";
import { WorkforceService } from "@/lib/services/WorkforceService";
import { cn } from "@/lib/utils";

import { FREQUENCY_LABELS, workforceKeys } from "./shared";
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
 * Novo funcionário e edição (EQ-05 a EQ-10, FP-06 a FP-10): nome, WhatsApp, data de início, cargo em cartões, PIN de
 * 4 números gerado pelo servidor ("Gerar outro"), valor do dia (obrigatório para quem não é Admin), frequência de
 * pagamento, chave Pix e quanto vale a meia diária. Diária nova vale a partir de hoje (FP-11).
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
  const [hiredAt, setHiredAt] = useState("");
  const [rate, setRate] = useState("");
  const [frequency, setFrequency] = useState<PayFrequency>("weekly");
  const [pixKey, setPixKey] = useState("");
  const [halfPercent, setHalfPercent] = useState("50");

  const profile = useQuery({ queryKey: workforceKeys.profile(memberId ?? ""), queryFn: () => WorkforceService.payProfile(memberId!), enabled: !!memberId });
  useEffect(() => {
    if (!profile.data) return;
    setRate(profile.data.dailyRateCents !== null ? moneyInput(profile.data.dailyRateCents) : "");
    setFrequency(profile.data.frequency);
    setPixKey(profile.data.pixKey ?? "");
    setHalfPercent(String(profile.data.halfDayPercent));
  }, [profile.data]);

  useEffect(() => {
    if (!member) return;
    setName(member.name);
    setPhone(member.phone ? formatPhone(member.phone) : "");
    setRole(member.roles[0] ?? "waiter");
    setStatus(member.status);
    setHiredAt(member.hiredAt ?? "");
  }, [member]);

  const suggest = useMutation({ mutationFn: () => StaffService.suggestPin(), onSuccess: (r) => setPin(r.pin) });

  // Novo funcionário já nasce com um PIN sugerido (EQ-07).
  useEffect(() => {
    if (!memberId && pin === null && suggest.isIdle) suggest.mutate();
  }, [memberId, pin, suggest]);

  const rateCents = rate.trim() ? parseMoney(rate) : null;
  const half = Number(halfPercent);
  const isAdmin = role === "admin";
  const rateMissing = !isAdmin && (rateCents === null || rateCents <= 0);
  const halfInvalid = !Number.isInteger(half) || half < 1 || half > 100;

  const save = useMutation({
    mutationFn: async () => {
      const payload = { name: name.trim(), phone: toE164(phone), roles: [role], hiredAt: hiredAt || null };
      let saved: StaffMember;
      if (!memberId) saved = await StaffService.create({ ...payload, pin });
      else {
        saved = await StaffService.update(memberId, { ...payload, status });
        if (pin) saved = await StaffService.setPin(memberId, pin);
      }
      // FP-08 a FP-10: o perfil de pagamento vai logo depois; se falhar, o funcionário já existe e dá para corrigir na edição.
      await WorkforceService.savePayProfile(saved.id, {
        dailyRateCents: rateCents && rateCents > 0 ? rateCents : null,
        frequency,
        pixKey: pixKey.trim() || null,
        halfDayPercent: half,
      });
      return { member: saved, pin };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
      if (memberId && !result.pin) {
        router.push(`/equipe/${memberId}`);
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
          <Field label="Data de início" type="date" value={hiredAt} onChange={(e) => setHiredAt(e.target.value)} error={fields.hiredAt} />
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

        <Card>
          <h2 className="mb-1 font-display text-xl">Pagamento</h2>
          <p className="mb-4 text-sm text-gray-700">
            {isAdmin ? "O dono pode ficar sem diária." : "Valor de um dia trabalhado. Se mudar depois, vale a partir do dia da mudança."}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={isAdmin ? "Valor do dia (opcional)" : "Valor do dia (R$)"} inputMode="decimal" placeholder="80,00" value={rate}
              onChange={(e) => setRate(e.target.value)} error={rate.trim() && (rateCents === null || rateCents < 0) ? "Valor inválido." : undefined} />
            <Field label="Meia diária (% da diária)" inputMode="numeric" value={halfPercent} onChange={(e) => setHalfPercent(e.target.value.replace(/\D/g, "").slice(0, 3))}
              hint={!halfInvalid && rateCents ? `Meia diária: R$ ${moneyInput(Math.round((rateCents * half) / 100))}` : undefined} error={halfInvalid ? "De 1 a 100." : undefined} />
            <Field label="Chave Pix (opcional)" value={pixKey} onChange={(e) => setPixKey(e.target.value)} maxLength={140} />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Recebe por</span>
              <div role="radiogroup" aria-label="Frequência de pagamento" className="grid grid-cols-4 gap-1 rounded-xl bg-gray-200 p-1">
                {(Object.keys(FREQUENCY_LABELS) as PayFrequency[]).map((f) => (
                  <button key={f} type="button" role="radio" aria-checked={frequency === f} onClick={() => setFrequency(f)}
                    className={cn("h-10 rounded-lg text-sm font-semibold", frequency === f ? "bg-black-800 text-white" : "hover:bg-white")}>
                    {FREQUENCY_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {profile.data && profile.data.history.length > 1 && (
            <p className="mt-3 text-xs text-gray-700">
              Diárias anteriores: {profile.data.history.slice(1).map((h) => `R$ ${moneyInput(h.dailyRateCents)} desde ${h.validFrom.split("-").reverse().join("/")}`).join(" · ")}
            </p>
          )}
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
          <Button type="button" variant="secondary" size="lg" onClick={() => router.push(memberId ? `/equipe/${memberId}` : "/equipe")}>Cancelar</Button>
          <Button type="submit" size="lg" loading={save.isPending} disabled={!name.trim() || (!memberId && !pin) || rateMissing || halfInvalid}>
            {!save.isPending && <CheckIcon className="size-5" />} {memberId ? "Salvar" : "Adicionar à equipe"}
          </Button>
        </div>
      </form>
    </>
  );
}
