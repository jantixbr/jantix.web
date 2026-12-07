import type { Metadata } from "next";

import { ReportsScreen } from "@/components/relatorios/reports-screen";

export const metadata: Metadata = { title: "Relatórios" };

export default function RelatoriosPage() {
  return <ReportsScreen />;
}
