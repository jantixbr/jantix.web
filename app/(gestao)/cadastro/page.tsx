import type { Metadata } from "next";

import { SignUpScreen } from "@/components/gestao/signup-screen";

export const metadata: Metadata = {
  title: "Assinar: 14 dias grátis",
  description: "Crie a conta do seu restaurante na Jantix: comandas, caixa, estoque e financeiro por R$ 120 por mês, com 14 dias de teste grátis.",
  alternates: { canonical: "/cadastro" },
  // O resto da gestão é noindex (layout); esta página pode aparecer no Google.
  robots: { index: true, follow: true },
};

export default function CadastroPage() {
  return <SignUpScreen />;
}
