import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminLogin } from "@/components/admin/admin-login";

export const metadata: Metadata = { title: "Admin · Entrar" };

export default function AdminEntrarPage() {
  return (
    <Suspense>
      <AdminLogin />
    </Suspense>
  );
}
