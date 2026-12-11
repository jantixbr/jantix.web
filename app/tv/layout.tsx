import type { Metadata } from "next";

import { SessionProvider } from "@/components/session/session-provider";

export const metadata: Metadata = {
  title: "Tela da casa",
  robots: { index: false, follow: false },
};

/**
 * As telas grandes foram desenhadas em 1920 px de largura. A TV pode entregar menos: um notebook por HDMI com
 * escala de 300% deixa só ~1280 px. Como o Tailwind mede em rem, a raiz proporcional à largura mantém o mesmo
 * desenho em qualquer TV. O piso de 10 px preserva a leitura e o toque em tablet. Aqui dentro, use rem e não px.
 */
const ROOT_FONT_SIZE = "html { font-size: max(10px, calc(100vw / 120)); }";

/** Telas grandes (TV-01 a TV-17): sessão de aparelho pareado, sem login a cada uso (TV-09). */
export default function TvLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider mode="device">
      <style>{ROOT_FONT_SIZE}</style>
      {children}
    </SessionProvider>
  );
}
