import { faq, plan } from "@/lib/landing";
import { siteUrl } from "@/lib/site";

const organizationId = `${siteUrl}/#organization`;

/** Dados estruturados da landing (schema.org). Só entra o que também está escrito na página. */
const graph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: "Jantix",
      url: `${siteUrl}/`,
      logo: `${siteUrl}/android-chrome-512x512.png`,
      email: "suporte@jantix.com.br",
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "Jantix",
      url: `${siteUrl}/`,
      inLanguage: "pt-BR",
      publisher: { "@id": organizationId },
    },
    {
      "@type": "SoftwareApplication",
      name: "Jantix",
      url: `${siteUrl}/`,
      description: "Sistema de comandas e gestão para jantinhas, espetinhos, restaurantes e marmitarias.",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, Android",
      inLanguage: "pt-BR",
      featureList: [...plan.includes],
      publisher: { "@id": organizationId },
      offers: {
        "@type": "Offer",
        url: `${siteUrl}/cadastro`,
        price: plan.priceValue,
        priceCurrency: "BRL",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: plan.priceValue,
          priceCurrency: "BRL",
          billingDuration: 1,
          unitCode: "MON",
        },
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};

/** O "<" escapado impede que um texto feche a tag <script>. */
export const landingJsonLd = JSON.stringify(graph).replace(/</g, "\\u003c");
