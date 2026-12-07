import type { Metadata } from "next";

import { SplitScreen } from "@/components/caixa/split-screen";

export const metadata: Metadata = { title: "Dividir a conta" };

export default function DividirPage({ params }: { params: { id: string } }) {
  return <SplitScreen tabId={params.id} />;
}
