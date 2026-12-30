import type { MetadataRoute } from "next";

import { isIndexable, siteUrl } from "@/lib/site";

/**
 * As áreas logadas não entram no Disallow de propósito: elas têm `noindex`, e o Google só vê o `noindex`
 * de uma página que ele pode abrir.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${siteUrl}/sitemap.xml` };
}
