import type { Metadata } from "next";

import { StaffForm } from "@/components/equipe/staff-form";

export const metadata: Metadata = { title: "Editar funcionário" };

export default function EditarFuncionarioPage({ params }: { params: { id: string } }) {
  return <StaffForm memberId={params.id} />;
}
