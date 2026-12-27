import type { Metadata } from "next";

import { DevicesSection } from "@/components/gestao/devices-section";
import { FloorSettings } from "@/components/gestao/floor-settings";
import { ComandasSettings, RestaurantSettings } from "@/components/gestao/restaurant-settings";
import { PageHeader } from "@/components/gestao/app-shell";
import { ScreensSettings, WaiterSettings } from "@/components/gestao/screens-settings";

export const metadata: Metadata = { title: "Configurações" };

/**
 * Configurações (08-equipe-configuracoes.md). Lote 1: telas grandes (EQ-18) e aparelhos (EQ-19).
 * Lote 2: salão e cobrança (EQ-13, EQ-15, EQ-20) e formas de pagamento (EQ-16).
 * Lote 3: restaurante com horário de funcionamento (EQ-11) e quantidade de comandas (EQ-14).
 */
export default function ConfiguracoesPage() {
  return (
    <>
      <PageHeader title="Configurações" description="Restaurante, comandas, cobrança, telas da casa e aparelhos pareados." />
      <div className="flex max-w-4xl flex-col gap-6">
        <RestaurantSettings />
        <ComandasSettings />
        <FloorSettings />
        <ScreensSettings />
        <WaiterSettings />
        <DevicesSection />
      </div>
    </>
  );
}
