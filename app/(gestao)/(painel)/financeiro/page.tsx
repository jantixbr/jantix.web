import type { Metadata } from "next";

import { FinanceScreen } from "@/components/financeiro/finance-screen";

export const metadata: Metadata = { title: "Financeiro" };

export default function FinanceiroPage() {
  return <FinanceScreen />;
}
