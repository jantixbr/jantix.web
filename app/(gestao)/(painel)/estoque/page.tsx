import type { Metadata } from "next";

import { StockScreen } from "@/components/estoque/stock-screen";

export const metadata: Metadata = { title: "Estoque" };

export default function EstoquePage() {
  return <StockScreen />;
}
