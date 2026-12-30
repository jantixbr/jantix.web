import type { Metadata, Viewport } from "next";

import { Footer } from "@/components/landing/footer";
import { Header } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { Faq, Features, FinalCta, HowItWorks, Origin, Pains, Pricing } from "@/components/landing/sections";
import { landingJsonLd } from "@/lib/structured-data";

const title = "Jantix: sistema para restaurante, espetinho e jantinha";
const description =
  "Sistema de comandas para jantinhas, espetinhos, marmitarias e restaurantes: pedido no celular, caixa, estoque e financeiro. R$ 120/mês, 14 dias grátis.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/",
    siteName: "Jantix",
    title,
    description,
    images: [{ url: "/og-image-1200x630.png", width: 1200, height: 630, alt: "Jantix, sistema de comandas e gestão para restaurantes" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#18181B",
};

export default function Page() {
  return (
    <div className={"jx-landing min-h-dvh bg-white font-jx-sans text-black-800 antialiased"}>
      <Header />
      <main>
        <Hero />
        <Pains />
        <HowItWorks />
        <Features />
        <Origin />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: landingJsonLd }} />
    </div>
  );
}
