import type { Metadata } from "next";

import { HistoryScreen } from "@/components/caixa/history-screen";

export const metadata: Metadata = { title: "Comandas" };

export default function ComandasPage() {
  return <HistoryScreen />;
}
