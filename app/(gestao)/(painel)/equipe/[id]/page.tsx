import type { Metadata } from "next";

import { StaffDetail } from "@/components/equipe/staff-detail";

export const metadata: Metadata = { title: "Funcionário" };

export default function FuncionarioPage({ params }: { params: { id: string } }) {
  return <StaffDetail memberId={params.id} />;
}
