import type { Metadata } from "next";

import { WeighingScreen } from "@/components/pesagem/weighing-screen";

export const metadata: Metadata = { title: "Pesagem" };

export default function PesagemPage() {
  return <WeighingScreen />;
}
