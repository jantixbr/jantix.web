import type { Metadata } from "next";

import { SessionProvider } from "@/components/session/session-provider";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Gestão (web): o dono entra com e-mail e senha (AS-13). */
export default function GestaoLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider mode="account">{children}</SessionProvider>;
}
