import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { siteUrl } from "@/lib/site";

import "./globals.css";

// Fontes da marca, hospedadas no projeto (licença OFL em app/fonts/jantix).
const inter = localFont({
  src: "./fonts/jantix/Inter-Variable.woff2",
  variable: "--font-jx-inter",
  weight: "100 900",
  display: "swap",
});

const baloo = localFont({
  src: "./fonts/jantix/Baloo2-ExtraBold.woff2",
  variable: "--font-jx-baloo",
  weight: "800",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Jantix", template: "%s · Jantix" },
  description: "Sua cozinha produz. A Jantix organiza.",
  applicationName: "Jantix",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Jantix",
    images: [{ url: "/og-image-1200x630.png", width: 1200, height: 630, alt: "Jantix" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#18181B",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${baloo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
