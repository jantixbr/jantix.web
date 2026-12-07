import type { Metadata } from "next";

import { SubscriptionScreen } from "@/components/assinatura/subscription-screen";

export const metadata: Metadata = { title: "Assinatura" };

export default function AssinaturaPage() {
  return <SubscriptionScreen />;
}
