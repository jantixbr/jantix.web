"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Card, PageHeader } from "@/components/gestao/app-shell";
import { roleLabel } from "@/components/gestao/pin-panel";
import { ArrowRightIcon, LockIcon, UsersIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { AttendanceDay, AttendanceStatus, WeekResponse, WeekStaff } from "@/lib/api/types/workforce";
import { formatMoney } from "@/lib/money";
import { WorkforceService } from "@/lib/services/WorkforceService";
import { cn } from "@/lib/utils";

import { initials } from "./staff-screen";
import { ATTENDANCE, ATTENDANCE_CYCLE, formatDays, TeamTabs, WeekPicker, weekday, workforceKeys } from "./shared";

/**
 * Presença da semana (FP-12 a FP-17): um funcionário por linha e os 7 dias nas colunas, hoje em destaque.
 * Um toque troca o dia (vazio → Trabalhou → Meia → Faltou → Folga). Dias futuros ficam vazios e dias já pagos, travados.
 * Quem entrou com o PIN hoje já vem marcado (FP-16).
 */
export function AttendanceScreen() {
  const queryClient = useQueryClient();
  const [start, setStart] = useState<string | undefined>(undefined);
  const week = useQuery({ queryKey: workforceKeys.week(start), queryFn: () => WorkforceService.week(start) });

  const set = useMutation({
    mutationFn: ({ staff, day, status }: { staff: WeekStaff; day: AttendanceDay; status: AttendanceStatus | null }) =>
      WorkforceService.setAttendance(staff.staffMemberId, day.date, status),
    // A grade muda na hora; se a API recusar, volta ao que estava.
    onMutate: async ({ staff, day, status }) => {
      const key = workforceKeys.week(start);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<WeekResponse>(key);
      if (previous)
        queryClient.setQueryData<WeekResponse>(key, {
          ...previous,
          staff: previous.staff.map((s) => s.staffMemberId !== staff.staffMemberId ? s : {
            ...s,
            days: s.days.map((d) => (d.date === day.date ? { ...d, status, source: status ? "manual" : null } : d)),
          }),
        });
      return { previous };
    },
    onError: (_e, _v, context) => context?.previous && queryClient.setQueryData(workforceKeys.week(start), context.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workforceKeys.all }),
  });

  const data = week.data;

  return (
    <>
      <PageHeader
        title="Equipe"
        actions={
          <Link href="/equipe/pagamentos" className="inline-flex h-12 items-center gap-2 rounded-xl bg-black-800 px-5 font-semibold text-white hover:bg-black-700">
            <ArrowRightIcon className="size-5" /> Ir para pagamentos
          </Link>
        }
      />
      <TeamTabs active="/equipe/presenca" />

      {week.error && <Notice tone="error" className="mb-6">{parseApiError(week.error).firstMessage()}</Notice>}
      {set.error && <Notice tone="error" className="mb-6">{parseApiError(set.error).firstMessage()}</Notice>}

      {data && data.pinMarkedToday > 0 && data.today >= data.start && data.today <= data.end && (
        <Notice tone="info" className="mb-6">
          <span className="inline-flex items-center gap-2">
            <UsersIcon className="size-5 shrink-0" />
            Hoje, {data.pinMarkedToday} {data.pinMarkedToday === 1 ? "pessoa entrou" : "pessoas entraram"} com o PIN no app.
            A presença já foi marcada; confira e ajuste se precisar.
          </span>
        </Notice>
      )}

      <Card className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 pb-3">
          <h2 className="font-display text-xl">Dias trabalhados</h2>
          {data && <WeekPicker start={data.start} end={data.end} onChange={setStart} />}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 pb-4 text-sm">
          {(Object.keys(ATTENDANCE) as AttendanceStatus[]).map((s) => (
            <span key={s} className="inline-flex items-center gap-2">
              <span className={cn("size-4 rounded ring-1 ring-inset", ATTENDANCE[s].legend)} aria-hidden /> {ATTENDANCE[s].label}
            </span>
          ))}
          <span className="text-gray-700">Toque no dia para trocar.</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm">
            <thead>
              <tr className="border-y border-gray-400 text-xs text-gray-700">
                <th className="px-5 py-3 text-left font-semibold">Funcionário</th>
                {(data?.staff[0]?.days ?? []).map((d) => (
                  <th key={d.date} className="px-1 py-3 text-center font-semibold">
                    <span className="block">{weekday(d.date)}</span>
                    <span className="block font-display text-base text-black-800">{d.date.slice(8)}</span>
                    {d.date === data?.today && <span className="block text-[11px] font-bold text-black-800">hoje</span>}
                  </th>
                ))}
                <th className="px-3 py-3 text-right font-semibold">Dias</th>
                <th className="px-5 py-3 text-right font-semibold">Valor</th>
              </tr>
            </thead>
            <tbody>
              {week.isLoading && <tr><td colSpan={10} className="px-5 py-8 text-center text-gray-700">Carregando…</td></tr>}
              {data?.staff.length === 0 && <tr><td colSpan={10} className="px-5 py-8 text-center text-gray-700">Ninguém na equipe ainda.</td></tr>}
              {data?.staff.map((s) => (
                <tr key={s.staffMemberId} className="border-b border-gray-400 last:border-0">
                  <td className="px-5 py-2">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gray-200 text-xs font-bold">{initials(s.name)}</span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{s.name}</p>
                        <p className="truncate text-xs text-gray-700">
                          {roleLabel(s.roles)}{s.dailyRateCents !== null && ` · ${formatMoney(s.dailyRateCents)}/dia`}
                        </p>
                      </div>
                    </div>
                  </td>
                  {s.days.map((d) => (
                    <td key={d.date} className="px-1 py-2">
                      <DayCell day={d} today={data.today} name={s.name} disabled={set.isPending}
                        onChange={(status) => set.mutate({ staff: s, day: d, status })} />
                    </td>
                  ))}
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatDays(s.daysWorked)}</td>
                  <td className="px-5 py-2 text-right font-semibold tabular-nums">{s.dailyRateCents === null ? "—" : formatMoney(s.daysCents)}</td>
                </tr>
              ))}
            </tbody>
            {data && data.staff.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-black-800">
                  <td className="px-5 py-4 font-semibold" colSpan={8}>Total da semana</td>
                  <td className="px-3 py-4 text-right font-display text-lg tabular-nums">{formatDays(data.totalDays)}</td>
                  <td className="px-5 py-4 text-right font-display text-lg tabular-nums">{formatMoney(data.totalCents)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>
    </>
  );
}

function DayCell({ day, today, name, disabled, onChange }: {
  day: AttendanceDay;
  today: string;
  name: string;
  disabled: boolean;
  onChange: (status: AttendanceStatus | null) => void;
}) {
  const future = day.date > today;
  const meta = day.status ? ATTENDANCE[day.status] : null;
  const label = `${name}, ${weekday(day.date)} ${day.date.slice(8)}: ${meta?.label ?? "vazio"}${day.source === "pin" ? " (entrou com PIN)" : ""}${day.locked ? ", já pago" : ""}`;

  if (future)
    return <div className="mx-auto flex h-12 w-full min-w-11 items-center justify-center rounded-xl ring-1 ring-inset ring-gray-400 text-gray-600" aria-label={label}>—</div>;

  const next = ATTENDANCE_CYCLE[(ATTENDANCE_CYCLE.indexOf(day.status) + 1) % ATTENDANCE_CYCLE.length];
  return (
    <button type="button" disabled={disabled || day.locked} onClick={() => onChange(next)} aria-label={label}
      title={day.locked ? "Dia já pago: corrija com um vale ou extra" : day.source === "pin" ? "Entrou com o PIN" : undefined}
      className={cn("relative mx-auto flex h-12 w-full min-w-11 items-center justify-center rounded-xl text-sm font-bold",
        meta ? meta.cell : "ring-1 ring-inset ring-gray-450 text-gray-600 hover:bg-gray-200",
        day.date === today && "ring-2 ring-black-800",
        day.locked && "cursor-not-allowed opacity-70")}>
      {meta ? (day.status === "day_off" ? <span className="text-xs font-semibold">folga</span> : meta.short) : "—"}
      {day.locked && <LockIcon className="absolute right-1 top-1 size-3" />}
      {day.source === "pin" && !day.locked && <span className="absolute right-1.5 top-1 size-1.5 rounded-full bg-support-blue" aria-hidden />}
    </button>
  );
}
