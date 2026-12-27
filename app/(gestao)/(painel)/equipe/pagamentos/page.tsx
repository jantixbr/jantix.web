import type { Metadata } from "next";

import { PayrollScreen } from "@/components/equipe/payroll-screen";

export const metadata: Metadata = { title: "Pagamento da equipe" };

export default function PagamentosPage() {
  return <PayrollScreen />;
}
