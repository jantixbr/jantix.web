import type { Metadata, Viewport } from "next";

import { Footer } from "@/components/landing/footer";
import { Header } from "@/components/landing/header";
import { Hero } from "@/components/landing/hero";
import { Faq, Features, FinalCta, HowItWorks, Origin, Pains, Pricing } from "@/components/landing/sections";
import { faq } from "@/lib/landing";

const title = "Jantix — Muito mais que pedidos. Gestão de verdade.";
const description =
  "Comandas, churrasqueira, caixa, estoque e financeiro em um só lugar. Gestão simples para jantinhas, restaurantes, marmitarias e delivery. R$ 120 por mês, preço fixo.";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://jantix.com.br";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { absolute: title },
  description,
  applicationName: "Jantix",
  keywords: ["jantinha", "restaurante", "comanda", "churrasqueira", "marmitaria", "delivery", "gestão de restaurante"],
  alternates: { canonical: "/" },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "/",
    siteName: "Jantix",
    title,
    description: "Sua cozinha produz. A Jantix organiza.",
    images: [{ url: "/og-image-1200x630.png", width: 1200, height: 630, alt: "Jantix — Muito mais que pedidos. Gestão de verdade." }],
  },
  twitter: { card: "summary_large_image", title: "Jantix", description, images: ["/og-image-1200x630.png"] },
};

export const viewport: Viewport = {
  themeColor: "#18181B",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  );
}
