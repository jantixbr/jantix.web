import type { Metadata } from "next";

import { ForgotPasswordScreen } from "@/components/gestao/password-screens";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function EsqueciSenhaPage() {
  return <ForgotPasswordScreen />;
}
