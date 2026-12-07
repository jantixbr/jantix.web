import type { Metadata } from "next";
import { Suspense } from "react";

import { MenuScreen } from "@/components/cardapio/menu-screen";

export const metadata: Metadata = { title: "Cardápio" };

export default function CardapioPage() {
  return (
    <Suspense>
      <MenuScreen />
    </Suspense>
  );
}
