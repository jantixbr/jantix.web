"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { MoneyField, Toggle } from "@/components/caixa/shared";
import { Card } from "@/components/gestao/app-shell";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/notice";
import { parseApiError } from "@/lib/api/parseApiError";
import { PAYMENT_LABELS, PaymentMethod } from "@/lib/api/types/cash";
import { Permissions } from "@/lib/api/types/session";
import { moneyInput, parseMoney } from "@/lib/money";
import { EstablishmentService } from "@/lib/services/EstablishmentService";
import { MenuService } from "@/lib/services/MenuService";

const KEY = ["establishment", "settings"] as const;
const METHODS: PaymentMethod[] = ["pix", "cash", "debit", "credit", "voucher"];

/**
 * Salão e cobrança + formas de pagamento (EQ-13, EQ-15, EQ-16, EQ-20), salvos com um botão e confirmação (EQ-12).
 * O preço do quilo mora no produto padrão da pesagem ("Prato no quilo"): salvar aqui muda esse produto.
 */
export function FloorSettings() {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const settings = useQuery({ queryKey: KEY, queryFn: () => EstablishmentService.settings() });
  const menu = useQuery({ queryKey: ["menu"], queryFn: () => MenuService.get(), enabled: can(Permissions.MenuManage) });

  const weightProducts = useMemo(() => (menu.data?.categories ?? []).flatMap((c) => c.products).filter((p) => p.saleType === "weight" && p.active), [menu.data]);
  const [weightProductId, setWeightProductId] = useState<string | null>(null);
  const weightProduct = weightProducts.find((p) => p.id === weightProductId);

  const [pricePerKg, setPricePerKg] = useState("");
  const [feePercent, setFeePercent] = useState("");
  const [feeOn, setFeeOn] = useState(true);
  const [lostFee, setLostFee] = useState("");
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!settings.data) return;
    setFeePercent(String(settings.data.serviceFeePercent));
    setFeeOn(settings.data.serviceFeeDefaultOn);
    setLostFee(moneyInput(settings.data.lostComandaFeeCents));
    setMethods(settings.data.paymentMethods);
  }, [settings.data]);

  useEffect(() => {
    if (weightProductId || weightProducts.length === 0) return;
    const id = settings.data?.defaultWeightProductId && weightProducts.some((p) => p.id === settings.data!.defaultWeightProductId)
      ? settings.data.defaultWeightProductId
      : weightProducts[0].id;
    setWeightProductId(id);
  }, [settings.data, weightProductId, weightProducts]);

  useEffect(() => {
    if (weightProduct?.pricePerKgCents !== undefined && weightProduct.pricePerKgCents !== null) setPricePerKg(moneyInput(weightProduct.pricePerKgCents));
  }, [weightProduct]);

  const save = useMutation({
    mutationFn: async () => {
      const result = await EstablishmentService.updateSettings({
        serviceFeePercent: Number(feePercent.replace(",", ".")),
        serviceFeeDefaultOn: feeOn,
        lostComandaFeeCents: parseMoney(lostFee) ?? 0,
        paymentMethods: methods,
        ...(weightProductId ? { defaultWeightProductId: weightProductId } : {}),
      });
      const price = parseMoney(pricePerKg);
      if (weightProduct && price !== null && price !== weightProduct.pricePerKgCents) {
        await MenuService.setPricePerKg(weightProduct.id, price);
        await queryClient.invalidateQueries({ queryKey: ["menu"] });
      }
      return result;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(KEY, data);
      setSaved(true);
    },
  });

  const error = save.error ? parseApiError(save.error) : null;
  const fields = error?.fieldErrors() ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    save.mutate();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <Card aria-labelledby="salao" className="flex flex-col">
        <h2 id="salao" className="mb-2 font-display text-xl">Salão e cobrança</h2>
        {settings.error && <Notice tone="error">{parseApiError(settings.error).firstMessage()}</Notice>}

        {can(Permissions.MenuManage) && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-300 py-4">
            <div>
              <p className="font-semibold">Preço do quilo</p>
              <p className="text-sm text-gray-700">
                Usado na pesagem do prato{weightProduct ? ` (produto "${weightProduct.name}")` : ""}.
              </p>
            </div>
            <div className="flex items-end gap-3">
              {weightProducts.length > 1 && (
                <select value={weightProductId ?? ""} onChange={(e) => setWeightProductId(e.target.value)} aria-label="Produto da pesagem" className="h-12 rounded-xl border border-gray-450 bg-white px-3">
                  {weightProducts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
              {weightProduct ? (
                <MoneyField id="price-kg" label="Por quilo" value={pricePerKg} onChange={setPricePerKg} className="w-44" />
              ) : (
                <p className="text-sm text-gray-700">Cadastre um produto vendido por quilo no cardápio.</p>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-300 py-4">
          <div>
            <p className="font-semibold">Taxa de serviço</p>
            <p className="text-sm text-gray-700">Sugerida no fechamento da conta. O cliente pode recusar.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-28 items-center gap-2 rounded-xl border border-gray-450 bg-white px-3">
              <input
                inputMode="decimal"
                aria-label="Percentual da taxa de serviço"
                aria-invalid={!!fields.serviceFeePercent || undefined}
                value={feePercent}
                onChange={(e) => setFeePercent(e.target.value.replace(/[^\d,.]/g, ""))}
                className="w-full bg-transparent text-right font-semibold focus:outline-none"
              />
              <span className="text-gray-700">%</span>
            </div>
            <span className="flex items-center gap-2 text-sm">
              <Toggle checked={feeOn} onChange={setFeeOn} label="Taxa de serviço vem ligada nas contas" />
              Vem ligada
            </span>
          </div>
          {fields.serviceFeePercent && <p className="w-full text-sm text-support-red">{fields.serviceFeePercent}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-300 py-4">
          <div>
            <p className="font-semibold">Comanda perdida</p>
            <p className="text-sm text-gray-700">Taxa cobrada quando o cliente perde a comanda. O número fica bloqueado até ela aparecer.</p>
          </div>
          <MoneyField id="lost-fee" label="Taxa" value={lostFee} onChange={setLostFee} className="w-44" />
        </div>
      </Card>

      <Card aria-labelledby="formas">
        <h2 id="formas" className="mb-4 font-display text-xl">Formas de pagamento aceitas</h2>
        <div className="flex flex-wrap gap-6">
          {METHODS.map((m) => (
            <span key={m} className="flex items-center gap-3 font-semibold">
              <Toggle
                checked={methods.includes(m)}
                onChange={(on) => setMethods((prev) => (on ? [...prev, m] : prev.filter((x) => x !== m)))}
                label={PAYMENT_LABELS[m]}
              />
              {PAYMENT_LABELS[m]}
            </span>
          ))}
        </div>
        {methods.length === 0 && <p className="mt-3 text-sm text-support-red">Deixe ao menos uma forma ligada.</p>}
        {fields.paymentMethods && <p className="mt-3 text-sm text-support-red">{fields.paymentMethods}</p>}
      </Card>

      {error && Object.keys(fields).length === 0 && <Notice tone="error">{error.firstMessage()}</Notice>}
      {saved && <Notice tone="success">Configurações salvas.</Notice>}
      <Button type="submit" size="lg" loading={save.isPending} disabled={!settings.data || methods.length === 0} className="self-end">
        {!save.isPending && <CheckIcon className="size-5" />}
        Salvar configurações
      </Button>
    </form>
  );
}
