import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminEstablishmentDetailScreen } from "@/components/admin/admin-screens";

export const metadata: Metadata = { title: "Restaurante" };

export default function AdminRestaurantePage({ params }: { params: { id: string } }) {
  return (
    <Suspense>
      <AdminEstablishmentDetailScreen id={params.id} />
    </Suspense>
  );
}
