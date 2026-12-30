/**
 * Endereço oficial do site: canonical, sitemap, robots e Open Graph usam só este.
 * O domínio sem www redireciona para o www, e o Google precisa receber o endereço final:
 * por isso o "jantix.com.br" da variável vira "www.jantix.com.br".
 */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.jantix.com.br")
  .replace(/\/+$/, "")
  .replace(/^https?:\/\/jantix\.com\.br$/, "https://www.jantix.com.br");

/** Só o site de produção aparece no Google. Prévias da Vercel e ambiente local ficam de fora. */
export const isIndexable = process.env.VERCEL_ENV
  ? process.env.VERCEL_ENV === "production"
  : siteUrl === "https://www.jantix.com.br";
