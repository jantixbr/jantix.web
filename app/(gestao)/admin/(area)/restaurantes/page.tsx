import type { Metadata } from "next";

import { AdminEstablishmentsScreen } from "@/components/admin/admin-screens";

export const metadata: Metadata = { title: "Restaurantes" };

export default function AdminRestaurantesPage() {
  return <AdminEstablishmentsScreen />;
}
