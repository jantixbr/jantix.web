import type { Metadata } from "next";

import { StaffScreen } from "@/components/equipe/staff-screen";

export const metadata: Metadata = { title: "Equipe" };

export default function EquipePage() {
  return <StaffScreen />;
}
