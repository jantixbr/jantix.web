import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginScreen } from "@/components/gestao/login-screen";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Acesse a gestão do seu restaurante na Jantix com e-mail e senha.",
  alternates: { canonical: "/entrar" },
  // O resto da gestão é noindex (layout); esta página pode aparecer no Google.
  robots: { index: true, follow: true },
};

export default function LoginPage() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}
