"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { roleLabel } from "@/components/gestao/pin-panel";
import { CheckIcon, PencilIcon, PlusIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { Permissions } from "@/lib/api/types/session";
import { RolePermissions, StaffMember, StaffStatus, STATUS_LABELS } from "@/lib/api/types/staff";
import { formatMoney } from "@/lib/money";
import { StaffService } from "@/lib/services/StaffService";
import { WorkforceService } from "@/lib/services/WorkforceService";
import { cn } from "@/lib/utils";

import { Kpi } from "@/components/estoque/shared";

import { formatDays, PayStatusBadge, TeamTabs, weekLabel, workforceKeys } from "./shared";

export const staffKeys = { list: ["staff", "list"] as const, roles: ["staff", "roles"] as const };

/** O que cada permissão libera, em palavras da casa (EQ-02). */
export const PERMISSION_LABELS: { code: string; label: string }[] = [
  { code: Permissions.TabsOpen, label: "Abrir comandas" },
  { code: Permissions.OrdersCreate, label: "Lançar pedidos" },
  { code: Permissions.Weighing, label: "Pesar prato" },
  { code: Permissions.ItemsCancel, label: "Cancelar item" },
  { code: Permissions.Discount, label: "Dar desconto" },
  { code: Permissions.TabsReopen, label: "Reabrir conta" },
  { code: Permissions.CashOperate, label: "Operar o caixa" },
  { code: Permissions.StationView, label: "Ver fila da churrasqueira e da cozinha" },
  { code: Permissions.StationUpdate, label: "Mudar o status dos pedidos" },
  { code: Permissions.ReadyView, label: "Ver pedidos prontos" },
  { code: Permissions.StockView, label: "Ver estoque" },
  { code: Permissions.StockMove, label: "Lançar perda, consumo e produção" },
  { code: Permissions.StockManage, label: "Cadastrar e ajustar estoque" },
  { code: Permissions.PurchasingList, label: "Lista de compras" },
  { code: Permissions.PurchasingManage, label: "Entrada de mercadoria e fornecedores" },
  { code: Permissions.FinanceManage, label: "Financeiro" },
  { code: Permissions.ReportsView, label: "Relatórios" },
  { code: Permissions.MenuManage, label: "Cardápio" },
  { code: Permissions.StaffManage, label: "Equipe" },
  { code: Permissions.SettingsManage, label: "Configurações" },
  { code: Permissions.AuditView, label: "Auditoria" },
];

const STATUSES: StaffStatus[] = ["active", "day_off", "inactive"];

/**
 * Equipe · Funcionários (EQ-01 a EQ-04, FP-01 a FP-05): indicadores da semana, a tabela com função, diária, dias da
 * semana, valor a receber e situação do pagamento, o acesso (PIN) e a situação (Ativo, Folga, Inativo; folga não
 * bloqueia o PIN, inativo bloqueia na hora sem apagar o histórico). Embaixo, o quadro do que cada função pode fazer.
 */
export function StaffScreen() {
  const queryClient = useQueryClient();
  const staff = useQuery({ queryKey: staffKeys.list, queryFn: () => StaffService.list() });
  const week = useQuery({ queryKey: workforceKeys.week(), queryFn: () => WorkforceService.week() });
  const byId = new Map((week.data?.staff ?? []).map((w) => [w.staffMemberId, w]));

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: StaffStatus }) => StaffService.update(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: staffKeys.list });
      queryClient.invalidateQueries({ queryKey: workforceKeys.all });
    },
  });

  const w = week.data;
  const daily = w?.staff.filter((s) => s.dailyRateCents !== null).length ?? 0;

  return (
    <>
      <PageHeader
        title="Equipe"
        actions={
          <div className="flex gap-3">
            <Link href="/equipe/presenca" className="inline-flex h-12 items-center gap-2 rounded-xl px-5 font-semibold ring-1 ring-inset ring-gray-450 hover:bg-gray-200">
              <CheckIcon className="size-5" /> Marcar presença de hoje
            </Link>
            <Link href="/equipe/novo" className="inline-flex h-12 items-center gap-2 rounded-xl bg-black-800 px-5 font-semibold text-white hover:bg-black-700">
              <PlusIcon className="size-5" /> Adicionar funcionário
            </Link>
          </div>
        }
      />
      <TeamTabs active="/equipe" />

      {staff.error && <Notice tone="error" className="mb-6">{parseApiError(staff.error).firstMessage()}</Notice>}
      {setStatus.error && <Notice tone="error" className="mb-6">{parseApiError(setStatus.error).firstMessage()}</Notice>}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label="Pessoas na equipe" value={w ? String(w.peopleCount) : "…"} hint={w ? `${daily} ${daily === 1 ? "recebe" : "recebem"} por diária` : undefined} />
        <Kpi label="Dias trabalhados na semana" value={w ? formatDays(w.totalDays) : "…"} hint={w ? `Soma de todos · ${weekLabel(w.start, w.end).replace("Semana de ", "")}` : undefined} />
        <Kpi label="Falta pagar na semana" value={w ? formatMoney(w.dueCents) : "…"} hint={w ? `${formatMoney(w.paidCents)} já pago` : undefined} />
      </div>

      <Card className="mb-6 p-0">
        <div className="relative overflow-x-auto"><table className="w-full text-sm min-w-[60rem]">
          <thead>
            <tr className="border-b border-gray-400 text-left text-xs uppercase tracking-wide text-gray-700">
              <th className="px-5 py-3 font-semibold">Nome</th>
              <th className="py-3 font-semibold">Cargo</th>
              <th className="py-3 text-right font-semibold">Valor do dia</th>
              <th className="py-3 text-right font-semibold">Dias</th>
              <th className="py-3 text-right font-semibold">A receber</th>
              <th className="py-3 pl-4 font-semibold">Pagamento</th>
              <th className="py-3 font-semibold">Acesso</th>
              <th className="py-3 font-semibold">Situação</th>
              <th className="px-5 py-3 text-right font-semibold"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody>
            {staff.isLoading && <tr><td colSpan={9} className="px-5 py-8 text-center text-gray-700">Carregando…</td></tr>}
            {(staff.data?.items ?? []).map((member) => {
              const pay = byId.get(member.id);
              const noRate = !pay || pay.dailyRateCents === null;
              return (
                <tr key={member.id} className={cn("border-b border-gray-400 last:border-0", member.status === "inactive" && "text-gray-600")}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gray-200 text-sm font-bold">{initials(member.name)}</span>
                      <div>
                        <Link href={`/equipe/${member.id}`} className="font-semibold hover:underline">{member.name}</Link>
                        {member.phone && <p className="text-xs text-gray-700">{formatPhone(member.phone)}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="py-3">{roleLabel(member.roles)}</td>
                  <td className="py-3 text-right tabular-nums">{noRate ? "—" : formatMoney(pay.dailyRateCents!)}</td>
                  <td className="py-3 text-right tabular-nums">{pay ? formatDays(pay.daysWorked) : "—"}</td>
                  <td className="py-3 text-right font-semibold tabular-nums">{noRate || !pay ? "—" : formatMoney(Math.max(pay.dueCents, 0))}</td>
                  <td className="py-3 pl-4">{pay ? <PayStatusBadge status={pay.payStatus} /> : "—"}</td>
                  <td className="py-3 text-gray-700">{access(member)}</td>
                  <td className="py-3">
                    <StatusPicker value={member.status} disabled={setStatus.isPending} onChange={(status) => setStatus.mutate({ id: member.id, status })} name={member.name} />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Link href={`/equipe/${member.id}`} className="inline-flex items-center rounded-lg px-2.5 py-1.5 font-semibold hover:bg-gray-200">Detalhe</Link>
                      <Link href={`/equipe/${member.id}/editar`} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold hover:bg-gray-200">
                        <PencilIcon className="size-4" /> Editar
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
      </Card>

      <RolesBoard />
    </>
  );
}

function StatusPicker({ value, onChange, disabled, name }: { value: StaffStatus; onChange: (s: StaffStatus) => void; disabled?: boolean; name: string }) {
  return (
    <div role="radiogroup" aria-label={`Situação de ${name}`} className="inline-flex rounded-lg bg-gray-200 p-0.5">
      {STATUSES.map((s) => (
        <button key={s} type="button" role="radio" aria-checked={value === s} disabled={disabled} onClick={() => value !== s && onChange(s)}
          className={cn("rounded-md px-3 py-1.5 text-xs font-bold",
            value === s ? (s === "inactive" ? "bg-support-red text-white" : s === "day_off" ? "bg-support-ambar text-white" : "bg-black-800 text-white") : "text-gray-700 hover:bg-white")}>
          {STATUS_LABELS[s]}
        </button>
      ))}
    </div>
  );
}

/** EQ-02: o quadro de permissões. O Admin vê tudo e não muda; nas outras funções o dono liga e desliga. */
function RolesBoard() {
  const queryClient = useQueryClient();
  const roles = useQuery({ queryKey: staffKeys.roles, queryFn: () => StaffService.roles() });
  const [savedRole, setSavedRole] = useState<string | null>(null);

  const toggle = useMutation({
    mutationFn: ({ role, permissions }: { role: RolePermissions; permissions: string[] }) =>
      StaffService.setRolePermissions(role.role, permissions),
    onSuccess: (_, { role }) => {
      queryClient.invalidateQueries({ queryKey: staffKeys.roles });
      setSavedRole(role.label);
    },
  });

  const list = roles.data?.items ?? [];

  return (
    <Card className="p-0">
      <div className="flex items-center justify-between p-5 pb-3">
        <div>
          <h2 className="font-display text-xl">O que cada função pode fazer</h2>
          <p className="text-sm text-gray-700">Vale para todos da função. A mudança vale no próximo acesso de cada um.</p>
        </div>
        {savedRole && <span className="flex items-center gap-1.5 text-sm font-semibold text-support-green"><CheckIcon className="size-4" /> {savedRole} atualizada</span>}
      </div>
      {toggle.error && <Notice tone="error" className="mx-5 mb-3">{parseApiError(toggle.error).firstMessage()}</Notice>}
      <div className="overflow-x-auto">
        <div className="overflow-x-auto"><table className="w-full text-sm min-w-[36rem]">
          <thead>
            <tr className="border-y border-gray-400 text-xs uppercase tracking-wide text-gray-700">
              <th className="px-5 py-3 text-left font-semibold">Permissão</th>
              {list.map((r) => <th key={r.role} className="px-2 py-3 text-center font-semibold">{r.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {PERMISSION_LABELS.map((p) => (
              <tr key={p.code} className="border-b border-gray-400 last:border-0">
                <td className="px-5 py-2.5">{p.label}</td>
                {list.map((r) => {
                  const on = r.permissions.includes(p.code);
                  const locked = r.role === "admin";
                  return (
                    <td key={r.role} className="px-2 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={locked || toggle.isPending}
                        aria-label={`${r.label}: ${p.label}`}
                        onChange={() => toggle.mutate({ role: r, permissions: on ? r.permissions.filter((x) => x !== p.code) : [...r.permissions, p.code] })}
                        className="size-4 accent-black-800"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
    </Card>
  );
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** +5562999998888 → (62) 99999-8888. */
export function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^55/, "");
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return phone;
}

function access(member: StaffMember) {
  if (member.status === "inactive") return "Bloqueado";
  if (member.hasPin && member.hasAccount) return "PIN e e-mail";
  if (member.hasAccount) return "E-mail e senha";
  return member.hasPin ? "PIN" : "Sem PIN";
}
