import type { Metadata } from "next";

import { AdminSupportScreen } from "@/components/admin/admin-screens";

export const metadata: Metadata = { title: "Suporte" };

export default function AdminSuportePage() {
  return <AdminSupportScreen />;
}
