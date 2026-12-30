import type { Metadata } from "next";

import { GoalForm } from "@/components/equipe/goal-form";

export const metadata: Metadata = { title: "Nova meta" };

export default function NovaMetaPage() {
  return <GoalForm />;
}
