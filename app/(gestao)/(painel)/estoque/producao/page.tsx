import type { Metadata } from "next";

import { ProductionScreen } from "@/components/estoque/production-screen";

export const metadata: Metadata = { title: "Produção" };

export default function ProducaoPage() {
  return <ProductionScreen />;
}
