import type { Metadata } from "next";

import { CashScreen } from "@/components/caixa/cash-screen";

export const metadata: Metadata = { title: "Caixa" };

export default function CaixaPage() {
  return <CashScreen />;
}
