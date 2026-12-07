import type { Metadata } from "next";
import { Suspense } from "react";

import { PurchaseScreen } from "@/components/estoque/purchase-screen";

export const metadata: Metadata = { title: "Entrada de mercadoria" };

export default function EntradaPage() {
  return (
    <Suspense>
      <PurchaseScreen />
    </Suspense>
  );
}
