import type { Metadata } from "next";

import { GoalsScreen } from "@/components/equipe/goals-screen";

export const metadata: Metadata = { title: "Metas da equipe" };

export default function MetasPage() {
  return <GoalsScreen />;
}
