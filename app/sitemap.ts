import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/site";

/** Páginas públicas. Mude a data quando o conteúdo da página mudar: data que muda a cada build é ignorada pelo Google. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl}/`, lastModified: "2026-12-30" },
    { url: `${siteUrl}/cadastro`, lastModified: "2026-12-30" },
    { url: `${siteUrl}/termos`, lastModified: "2026-12-07" },
    { url: `${siteUrl}/privacidade`, lastModified: "2026-12-07" },
  ];
}
