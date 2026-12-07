import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordScreen } from "@/components/gestao/password-screens";

export const metadata: Metadata = { title: "Nova senha", referrer: "no-referrer" };

export default function RedefinirSenhaPage() {
  return (
    <Suspense>
      <ResetPasswordScreen />
    </Suspense>
  );
}
