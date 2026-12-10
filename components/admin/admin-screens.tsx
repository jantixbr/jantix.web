"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";

import { Kpi } from "@/components/estoque/shared";
import { Card, PageHeader } from "@/components/gestao/app-shell";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ArrowLeftIcon, SearchIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { ADMIN_ACTION_LABELS, AdminAction, AdminEstablishment, AdminEstablishmentDetail, AdminInvoice } from "@/lib/api/types/admin";
import { INVOICE_LABELS, SUBSCRIPTION_LABELS, SubscriptionStatus } from "@/lib/api/types/billing";
import { formatMoney } from "@/lib/money";
import { adminKeys, AdminService } from "@/lib/services/AdminService";
import { cn } from "@/lib/utils";

import { ago, day, StatusBadge } from "./admin-shell";

const STATUSES: (SubscriptionStatus | "")[] = ["", "trialing", "active", "past_due", "suspended", "canceled"];

// ------------------------------------------------------------------------- AD-02

/** Visão geral (AD-02): os números da Jantix e o que precisa de atenção. */
export function AdminOverviewScreen() {
  const overview = useQuery({ queryKey: adminKeys.overview, queryFn: () => AdminService.overview() });
  const attention = useQuery({ queryKey: adminKeys.establishments("", ""), queryFn: () => AdminService.establishments() });
  const actions = useQuery({ queryKey: adminKeys.actions, queryFn: () => AdminService.actions() });
  const o = overview.data;
  const pending = (attention.data?.items ?? []).filter((e) => e.subscriptionStatus === "past_due" || e.subscriptionStatus === "suspended");
  const [opening, setOpening] = useState<AdminEstablishment | null>(null);

  return (
    <>
      <PageHeader title="Visão geral" description="Todos os restaurantes da Jantix." />
      {overview.error && <Notice tone="error" className="mb-6">{parseApiError(overview.error).firstMessage()}</Notice>}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Restaurantes ativos" value={o ? String(o.active) : "…"} hint={o ? `${o.trialing} em teste` : undefined} />
        <Kpi label="Receita mensal recorrente" value={o ? formatMoney(o.mrrCents) : "…"} tone="good" hint="Assinaturas ativas e pendentes" />
        <Kpi label="Pagamentos pendentes" value={o ? String(o.pastDue + o.suspended) : "…"} tone={o && o.pastDue + o.suspended > 0 ? "danger" : "default"}
          hint={o ? `${formatMoney(o.openAmountCents)} em aberto` : undefined} />
        <Kpi label="Comandas hoje" value={o ? String(o.tabsToday) : "…"} hint="Em todos os restaurantes, desde as 06:00" />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Card className="p-0">
          <h2 className="p-5 pb-3 font-display text-xl">Precisam de atenção</h2>
          <EstablishmentTable rows={pending} onOpen={setOpening} empty="Nenhum restaurante com pagamento pendente." />
        </Card>
        <Card className="p-0">
          <div className="flex items-center justify-between p-5 pb-3">
            <h2 className="font-display text-xl">Últimas ações</h2>
            <Link href="/admin/suporte" className="text-sm font-semibold underline">Ver todas</Link>
          </div>
          <ActionList rows={(actions.data?.items ?? []).slice(0, 8)} />
        </Card>
      </div>
      {opening && <OpenDialog establishment={opening} onClose={() => setOpening(null)} />}
    </>
  );
}

// ------------------------------------------------------------------------- AD-03

/** Restaurantes (AD-03): busca por nome ou cidade, filtro por situação e "Abrir" com motivo. */
export function AdminEstablishmentsScreen() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<SubscriptionStatus | "">("");
  const [term, setTerm] = useState("");
  const list = useQuery({ queryKey: adminKeys.establishments(term, status), queryFn: () => AdminService.establishments(term, status) });
  const [opening, setOpening] = useState<AdminEstablishment | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    setTerm(search.trim());
  }

  return (
    <>
      <PageHeader title="Restaurantes" description={list.data ? `${list.data.items.length} encontrados` : undefined} />
      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
          <form onSubmit={submit} className="flex h-11 w-full items-center sm:w-80 gap-2 rounded-xl border border-gray-450 bg-white px-3 focus-within:border-black-800">
            <SearchIcon className="size-4 text-gray-700" />
            <label htmlFor="admin-search" className="sr-only">Buscar por nome ou cidade</label>
            <input id="admin-search" value={search} onChange={(e) => setSearch(e.target.value)} onBlur={() => setTerm(search.trim())} placeholder="Buscar por nome ou cidade"
              className="w-full bg-transparent focus:outline-none" />
          </form>
          <div role="radiogroup" aria-label="Situação" className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => (
              <button key={s || "all"} type="button" role="radio" aria-checked={status === s} onClick={() => setStatus(s)}
                className={cn("h-9 rounded-lg px-3 text-sm font-semibold", status === s ? "bg-black-800 text-white" : "bg-gray-200 hover:bg-gray-400")}>
                {s ? SUBSCRIPTION_LABELS[s] : "Todas"}
              </button>
            ))}
          </div>
        </div>
        {list.error && <Notice tone="error" className="mx-5 mb-5">{parseApiError(list.error).firstMessage()}</Notice>}
        <EstablishmentTable rows={list.data?.items ?? []} onOpen={setOpening} empty={list.isLoading ? "Carregando…" : "Nenhum restaurante."} />
      </Card>
      {opening && <OpenDialog establishment={opening} onClose={() => setOpening(null)} />}
    </>
  );
}

function EstablishmentTable({ rows, onOpen, empty }: { rows: AdminEstablishment[]; onOpen: (e: AdminEstablishment) => void; empty: string }) {
  return (
    <div className="overflow-x-auto"><table className="w-full text-sm min-w-[36rem]">
      <thead>
        <tr className="border-y border-gray-400 text-left text-xs uppercase tracking-wide text-gray-700">
          <th className="px-5 py-3 font-semibold">Restaurante</th>
          <th className="py-3 font-semibold">Cidade</th>
          <th className="py-3 font-semibold">Assinatura</th>
          <th className="py-3 font-semibold">Cobrança</th>
          <th className="py-3 font-semibold">Último uso</th>
          <th className="px-5 py-3 text-right font-semibold"><span className="sr-only">Ações</span></th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-700">{empty}</td></tr>}
        {rows.map((e) => (
          <tr key={e.id} className="border-b border-gray-400 last:border-0">
            <td className="px-5 py-3">
              <p className="font-semibold">{e.tradeName}</p>
              <p className="text-xs text-gray-700">Desde {day(e.createdAt)}</p>
            </td>
            <td className="py-3 text-gray-700">{e.city ? `${e.city}${e.state ? ` · ${e.state}` : ""}` : "—"}</td>
            <td className="py-3">
              <StatusBadge status={e.subscriptionStatus} />
              {e.subscriptionStatus === "trialing" && e.trialEndsAt && <p className="mt-1 text-xs text-gray-700">até {day(e.trialEndsAt)}</p>}
            </td>
            <td className="py-3">
              {e.openAmountCents > 0 ? (
                <span className="font-semibold text-support-red">{formatMoney(e.openAmountCents)} em aberto</span>
              ) : e.billingStatus ? (
                <span className="text-gray-700">{INVOICE_LABELS[e.billingStatus] ?? e.billingStatus}</span>
              ) : (
                <span className="text-gray-700">—</span>
              )}
            </td>
            <td className="py-3 text-gray-700">{ago(e.lastUsedAt)}</td>
            <td className="px-5 py-3 text-right">
              <Button variant="secondary" onClick={() => onOpen(e)}>Abrir</Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

/** AD-06: antes de abrir os dados, o motivo (fica registrado com quem e quando). */
function OpenDialog({ establishment, onClose }: { establishment: AdminEstablishment; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    router.push(`/admin/restaurantes/${establishment.id}?motivo=${encodeURIComponent(reason.trim())}`);
  }

  return (
    <Dialog title={`Abrir ${establishment.tradeName}`} description="O acesso aos dados de um restaurante fica registrado: quem, quando e por quê." onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Ex.: dono pediu ajuda com o fechamento do caixa" />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={reason.trim().length < 5}>Abrir</Button>
        </div>
      </form>
    </Dialog>
  );
}

// ------------------------------------------------------------------------- AD-04, AD-05

/** Detalhe (AD-04) com as ações do MVP (AD-05): estender o teste e reativar a conta, ambas com motivo. */
export function AdminEstablishmentDetailScreen({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const reason = useSearchParams().get("motivo") ?? "";
  const detail = useQuery({
    queryKey: ["admin", "establishment", id, reason],
    queryFn: () => AdminService.establishment(id, reason),
    enabled: reason.trim().length >= 5,
    staleTime: Infinity,
    retry: false,
  });
  const [action, setAction] = useState<"extend" | "reactivate" | null>(null);

  const d = detail.data;
  const update = (data: AdminEstablishmentDetail) => {
    queryClient.setQueryData(["admin", "establishment", id, reason], data);
    queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "establishments"] });
    queryClient.invalidateQueries({ queryKey: adminKeys.actions });
  };

  const back = (
    <Link href="/admin/restaurantes" className="inline-flex h-12 items-center gap-2 rounded-xl px-4 font-semibold hover:bg-gray-200">
      <ArrowLeftIcon className="size-5" /> Restaurantes
    </Link>
  );

  if (reason.trim().length < 5) {
    return (
      <>
        <PageHeader title="Restaurante" actions={back} />
        <Notice tone="warning">Para abrir os dados de um restaurante, volte à lista e informe o motivo.</Notice>
      </>
    );
  }

  const s = d?.subscription;
  const canExtend = !!s && (s.status === "trialing" || (!s.everPaid && (s.status === "past_due" || s.status === "suspended")));
  const canReactivate = !!s && (s.status === "past_due" || s.status === "suspended" || s.status === "canceled" || s.cancelAtPeriodEnd);

  return (
    <>
      <PageHeader title={d?.tradeName ?? "Restaurante"} description={d ? [d.city, d.state].filter(Boolean).join(" · ") || undefined : undefined} actions={back} />
      {detail.error && <Notice tone="error" className="mb-6">{parseApiError(detail.error).firstMessage()}</Notice>}
      {detail.isLoading && <p className="text-gray-700">Carregando…</p>}

      {d && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex flex-col gap-6">
            <Card className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4">
                <h2 className="font-display text-xl">Assinatura</h2>
                {s && <StatusBadge status={s.status} />}
              </div>
              {s ? (
                <dl className="grid gap-4 text-sm sm:grid-cols-3">
                  <Info label="Plano" value={`${s.planName} · ${formatMoney(s.priceCents)}/mês`} />
                  <Info label="Situação desde" value={day(s.statusChangedAt)} />
                  <Info label={s.status === "trialing" ? "Teste até" : "Período até"} value={day(s.status === "trialing" ? s.trialEndsAt : s.currentPeriodEnd)} />
                  <Info label="Forma de pagamento" value={s.paymentMethod ?? "Não escolhida"} />
                  <Info label="Já pagou alguma vez" value={s.everPaid ? "Sim" : "Não"} />
                  <Info label="Cancelamento agendado" value={s.cancelAtPeriodEnd ? "Sim" : "Não"} />
                </dl>
              ) : (
                <p className="text-gray-700">Sem assinatura.</p>
              )}
              <div className="flex justify-end gap-3 border-t border-gray-400 pt-4">
                <Button variant="secondary" disabled={!canExtend} onClick={() => setAction("extend")}>Estender o teste</Button>
                <Button disabled={!canReactivate} onClick={() => setAction("reactivate")}>Reativar a conta</Button>
              </div>
            </Card>

            <Card className="p-0">
              <h2 className="p-5 pb-3 font-display text-xl">Faturas</h2>
              <InvoiceTable rows={d.invoices} showEstablishment={false} />
            </Card>
          </div>

          <div className="flex flex-col gap-6">
            <Card className="flex flex-col gap-3 text-sm">
              <h2 className="font-display text-xl">Dados</h2>
              <Info label="Razão social" value={d.legalName ?? "—"} />
              <Info label="CNPJ ou CPF" value={d.document ?? "—"} />
              <Info label="Telefone" value={d.phone ?? "—"} />
              <Info label="Cliente desde" value={day(d.createdAt)} />
              <Info label="Último uso" value={ago(d.lastUsedAt)} />
              <Info label="Uso" value={`${d.staffCount} na equipe · ${d.tabsLast30Days} comandas em 30 dias`} />
            </Card>
            <Card className="flex flex-col gap-3 text-sm">
              <h2 className="font-display text-xl">Contato do dono</h2>
              {d.owners.length === 0 && <p className="text-gray-700">Sem conta de dono cadastrada.</p>}
              {d.owners.map((o) => (
                <div key={o.email} className="border-t border-gray-400 pt-3 first-of-type:border-0 first-of-type:pt-0">
                  <p className="font-semibold">{o.name}</p>
                  <a href={`mailto:${o.email}`} className="block underline">{o.email}</a>
                  {o.phone && <a href={`https://wa.me/${o.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="block underline">{o.phone}</a>}
                  <p className="text-xs text-gray-700">Último login: {ago(o.lastLoginAt)}</p>
                </div>
              ))}
            </Card>
            <Card className="p-0">
              <h2 className="p-5 pb-3 font-display text-xl">Histórico de suporte</h2>
              <ActionList rows={d.supportLog} hideEstablishment />
            </Card>
          </div>
        </div>
      )}

      {d && action && <ActionDialog kind={action} detail={d} onClose={() => setAction(null)} onDone={update} />}
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-gray-700">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function ActionDialog({ kind, detail, onClose, onDone }: {
  kind: "extend" | "reactivate";
  detail: AdminEstablishmentDetail;
  onClose: () => void;
  onDone: (d: AdminEstablishmentDetail) => void;
}) {
  const [days, setDays] = useState(kind === "extend" ? "7" : "30");
  const [reason, setReason] = useState("");
  const max = kind === "extend" ? 60 : 90;
  const value = Number(days);

  const save = useMutation({
    mutationFn: () => (kind === "extend" ? AdminService.extendTrial(detail.id, value, reason.trim()) : AdminService.reactivate(detail.id, value, reason.trim())),
    onSuccess: (data) => {
      onDone(data);
      onClose();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Dialog
      title={kind === "extend" ? "Estender o teste" : "Reativar a conta"}
      description={kind === "extend"
        ? "Teste ainda valendo: soma os dias. Teste vencido sem pagamento: recomeça agora e a fatura em aberto é anulada."
        : "A conta volta a funcionar já, pelo período escolhido. O cancelamento agendado sai e as faturas em aberto são anuladas."}
      onClose={onClose}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label={`Dias (1 a ${max})`} inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
        <Field label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
          placeholder={kind === "extend" ? "Ex.: piloto, o dono pediu mais uma semana" : "Ex.: pagou por transferência"} hint="Fica registrado com o seu nome." />
        {save.error && <Notice tone="error">{parseApiError(save.error).firstMessage()}</Notice>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={save.isPending} disabled={!(value >= 1 && value <= max) || reason.trim().length < 5}>Confirmar</Button>
        </div>
      </form>
    </Dialog>
  );
}

// ------------------------------------------------------------------------- Cobranças e Suporte

export function AdminInvoicesScreen() {
  const [status, setStatus] = useState("");
  const invoices = useQuery({ queryKey: adminKeys.invoices(status), queryFn: () => AdminService.invoices(status) });
  const total = useMemo(() => (invoices.data?.items ?? []).filter((i) => i.status === "open" || i.status === "failed").reduce((a, i) => a + i.amountCents, 0), [invoices.data]);
  const filters: { key: string; label: string }[] = [{ key: "", label: "Todas" }, { key: "failed", label: "Falharam" }, { key: "open", label: "Em aberto" }, { key: "paid", label: "Pagas" }];

  return (
    <>
      <PageHeader title="Cobranças" description={total > 0 ? `${formatMoney(total)} em aberto nesta lista` : "Mensalidades de todos os restaurantes."} />
      <Card className="p-0">
        <div role="radiogroup" aria-label="Situação da fatura" className="flex gap-1.5 p-5">
          {filters.map((f) => (
            <button key={f.key || "all"} type="button" role="radio" aria-checked={status === f.key} onClick={() => setStatus(f.key)}
              className={cn("h-9 rounded-lg px-3 text-sm font-semibold", status === f.key ? "bg-black-800 text-white" : "bg-gray-200 hover:bg-gray-400")}>
              {f.label}
            </button>
          ))}
        </div>
        {invoices.error && <Notice tone="error" className="mx-5 mb-5">{parseApiError(invoices.error).firstMessage()}</Notice>}
        <InvoiceTable rows={invoices.data?.items ?? []} showEstablishment />
      </Card>
    </>
  );
}

function InvoiceTable({ rows, showEstablishment }: { rows: AdminInvoice[]; showEstablishment: boolean }) {
  return (
    <div className="overflow-x-auto"><table className="w-full text-sm min-w-[36rem]">
      <thead>
        <tr className="border-y border-gray-400 text-left text-xs uppercase tracking-wide text-gray-700">
          {showEstablishment && <th className="px-5 py-3 font-semibold">Restaurante</th>}
          <th className={cn("py-3 font-semibold", !showEstablishment && "px-5")}>Mês</th>
          <th className="py-3 font-semibold">Vencimento</th>
          <th className="py-3 font-semibold">Pagamento</th>
          <th className="py-3 text-right font-semibold">Valor</th>
          <th className="px-5 py-3 font-semibold">Situação</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={6} className="px-5 py-8 text-center text-gray-700">Nenhuma fatura.</td></tr>}
        {rows.map((i) => (
          <tr key={i.id} className="border-b border-gray-400 last:border-0">
            {showEstablishment && <td className="px-5 py-3 font-semibold">{i.tradeName}</td>}
            <td className={cn("py-3 capitalize", !showEstablishment && "px-5")}>{new Date(i.periodStart).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</td>
            <td className="py-3 text-gray-700">{i.dueDate.split("-").reverse().join("/")}</td>
            <td className="py-3 text-gray-700">{i.paidAt ? `${day(i.paidAt)}${i.method ? ` · ${i.method}` : ""}` : "—"}</td>
            <td className="py-3 text-right font-semibold tabular-nums">{formatMoney(i.amountCents)}</td>
            <td className={cn("px-5 py-3", (i.status === "failed" || i.status === "open") && "font-semibold text-support-red")}>{INVOICE_LABELS[i.status] ?? i.status}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

/** Suporte (AD-06, AD-07): o registro de tudo o que a equipe fez e abriu. */
export function AdminSupportScreen() {
  const actions = useQuery({ queryKey: adminKeys.actions, queryFn: () => AdminService.actions() });
  return (
    <>
      <PageHeader title="Suporte" description="Cada abertura de dados e cada ação da equipe, com quem, quando e por quê. Não dá para apagar." />
      {actions.error && <Notice tone="error" className="mb-6">{parseApiError(actions.error).firstMessage()}</Notice>}
      <Card className="p-0">
        <ActionList rows={actions.data?.items ?? []} />
      </Card>
    </>
  );
}

function ActionList({ rows, hideEstablishment }: { rows: AdminAction[]; hideEstablishment?: boolean }) {
  if (rows.length === 0) return <p className="border-t border-gray-400 px-5 py-6 text-sm text-gray-700">Nada registrado ainda.</p>;
  return (
    <ul>
      {rows.map((a) => (
        <li key={a.id} className="flex flex-col gap-0.5 border-t border-gray-400 px-5 py-3 text-sm">
          <p>
            <span className="font-semibold">{a.adminName}</span> · {ADMIN_ACTION_LABELS[a.action] ?? a.action}
            {!hideEstablishment && a.tradeName && <> · <span className="font-semibold">{a.tradeName}</span></>}
          </p>
          <p className="text-gray-700">“{a.reason}”</p>
          <p className="text-xs text-gray-700">{new Date(a.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
        </li>
      ))}
    </ul>
  );
}
