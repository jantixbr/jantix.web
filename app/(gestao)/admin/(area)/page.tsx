import type { Metadata } from "next";

import { AdminOverviewScreen } from "@/components/admin/admin-screens";

export const metadata: Metadata = { title: "Visão geral" };

export default function AdminPage() {
  return <AdminOverviewScreen />;
}
