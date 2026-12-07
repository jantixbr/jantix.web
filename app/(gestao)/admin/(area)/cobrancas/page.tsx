import type { Metadata } from "next";

import { AdminInvoicesScreen } from "@/components/admin/admin-screens";

export const metadata: Metadata = { title: "Cobranças" };

export default function AdminCobrancasPage() {
  return <AdminInvoicesScreen />;
}
