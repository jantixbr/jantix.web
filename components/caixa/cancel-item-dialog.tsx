"use client";

import { useMutation } from "@tanstack/react-query";
import { FormEvent, useState } from "react";

import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { CancelReasonCode, Tab } from "@/lib/api/types/floor";
import { Permissions } from "@/lib/api/types/session";
import { FloorService } from "@/lib/services/FloorService";
import { cn } from "@/lib/utils";

/** Motivos comuns com o código que a API guarda (os de erro de lançamento contam na meta de cancelamentos, MT-08). */
const REASONS: Record<string, CancelReasonCode> = {
  "Comanda errada": "wrong_tab",
  "Peso errado": "wrong_weight",
  "Lançado duas vezes": "duplicate",
  "Lançado errado": "wrong_entry",
  "Cliente desistiu": "gave_up",
};

/** Quem pode pedir o cancelamento (a API aceita quem lança pedido ou quem cancela item). */
export function useCanCancelItems() {
  const { can } = useSession();
  return can(Permissions.ItemsCancel) || can(Permissions.OrdersCreate);
}

/**
 * Cancelamento de um item da conta, com motivo (fica na auditoria). Sem a permissão de cancelar item,
 * pede o PIN de quem tem (ex.: o admin). Devolve a conta atualizada.
 */
export function CancelItemDialog({ itemId, description, onClose, onDone }: {
  itemId: string;
  /** O que está sendo cancelado, ex.: "Comanda 27 · Prato no quilo (0,540 kg) · R$ 37,26". */
  description: string;
  onClose: () => void;
  onDone: (tab: Tab) => void;
}) {
  const { can } = useSession();
  const needsPin = !can(Permissions.ItemsCancel);
  const [reason, setReason] = useState("");
  const [pin, setPin] = useState("");

  const cancel = useMutation({
    mutationFn: () => FloorService.cancelItem(itemId, reason.trim(), needsPin ? pin : null, REASONS[reason.trim()] ?? "other"),
    onSuccess: onDone,
  });
  const error = cancel.error ? parseApiError(cancel.error) : null;
  const fields = error?.fieldErrors() ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    if (reason.trim()) cancel.mutate();
  }

  return (
    <Dialog title="Cancelar lançamento?" description={description} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Motivos comuns">
          {Object.keys(REASONS).map((r) => (
            <button key={r} type="button" onClick={() => setReason(r)} aria-pressed={reason === r}
              className={cn("h-10 rounded-full px-4 text-sm font-semibold ring-1 ring-inset ring-gray-450",
                reason === r ? "bg-black-800 text-white ring-black-800" : "bg-white hover:bg-gray-200")}>
              {r}
            </button>
          ))}
        </div>
        <Field label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} required error={fields.reason} />
        {needsPin && (
          <Field label="PIN de quem autoriza" hint="Quem tem permissão de cancelar item (ex.: o admin) digita o PIN."
            type="password" inputMode="numeric" autoComplete="off" maxLength={6}
            value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} error={fields.approverPin} />
        )}
        {error && Object.keys(fields).length === 0 && <Notice tone="error">{error.firstMessage()}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Voltar</Button>
          <Button type="submit" variant="danger" loading={cancel.isPending} disabled={!reason.trim() || (needsPin && pin.length < 4)}>
            Cancelar o lançamento
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
