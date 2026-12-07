import type { Metadata } from "next";
import { Suspense } from "react";

import { AuditScreen } from "@/components/auditoria/audit-screen";

export const metadata: Metadata = { title: "Auditoria" };

export default function AuditoriaPage() {
  return (
    <Suspense>
      <AuditScreen />
    </Suspense>
  );
}
