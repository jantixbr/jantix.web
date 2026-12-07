import type { Metadata } from "next";

import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = { title: { template: "%s · Admin Jantix", default: "Admin Jantix" } };

/** Área da equipe da Jantix (09-administracao.md). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
