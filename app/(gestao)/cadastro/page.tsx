import type { Metadata } from "next";

import { SignUpScreen } from "@/components/gestao/signup-screen";

export const metadata: Metadata = { title: "Assinar a Jantix" };

export default function CadastroPage() {
  return <SignUpScreen />;
}
