import type { Metadata } from "next";

import { SessionProvider } from "@/components/session/session-provider";

export const metadata: Metadata = {
  title: "Tela da casa",
  robots: { index: false, follow: false },
};

/** Telas grandes (TV-01 a TV-17): sessão de aparelho pareado, sem login a cada uso (TV-09). */
export default function TvLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider mode="device">{children}</SessionProvider>;
}
