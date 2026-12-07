import type { Metadata } from "next";

import { ExpenseScreen } from "@/components/financeiro/expense-screen";

export const metadata: Metadata = { title: "Lançar despesa" };

export default function DespesaPage() {
  return <ExpenseScreen />;
}
