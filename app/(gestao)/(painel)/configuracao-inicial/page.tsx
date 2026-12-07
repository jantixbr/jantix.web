import type { Metadata } from "next";

import { Onboarding } from "@/components/gestao/onboarding";

export const metadata: Metadata = { title: "Configuração inicial" };

export default function ConfiguracaoInicialPage() {
  return <Onboarding />;
}
