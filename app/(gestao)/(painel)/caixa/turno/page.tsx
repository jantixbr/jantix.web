import type { Metadata } from "next";

import { ShiftScreen } from "@/components/caixa/shift-screen";

export const metadata: Metadata = { title: "Fechamento do caixa" };

export default function TurnoPage() {
  return <ShiftScreen />;
}
