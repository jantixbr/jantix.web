import type { Metadata } from "next";

import { StaffForm } from "@/components/equipe/staff-form";

export const metadata: Metadata = { title: "Novo funcionário" };

export default function NovoFuncionarioPage() {
  return <StaffForm />;
}
