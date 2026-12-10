import Link from "next/link";

import { Logo } from "@/components/logo";

/**
 * Páginas legais (AS-02b). A versão aqui é a mesma gravada no aceite (consent_documents, 91_seed_privacy.sql):
 * ao mudar o texto, publique uma versão nova no banco e troque CONSENT_VERSION no cadastro.
 */
export function LegalPage({ title, version, children }: { title: string; version: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-gray-100 px-6 py-12">
      <article className="mx-auto flex max-w-3xl flex-col gap-6">
        <Link href="/" aria-label="Jantix, página inicial" className="self-start">
          <Logo className="h-10 w-auto" />
        </Link>
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">{title}</h1>
          <p className="text-sm text-gray-700">Versão {version}</p>
        </header>
        <div className="flex flex-col gap-5 leading-relaxed text-black-800 [&_h2]:mt-4 [&_h2]:font-display [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
          {children}
        </div>
        <footer className="border-t border-gray-500 pt-5 text-sm text-gray-700">
          Dúvidas: <a href="mailto:suporte@jantix.com.br" className="font-semibold underline">suporte@jantix.com.br</a>
          {" · "}
          <Link href="/termos" className="underline">Termos de Uso</Link>
          {" · "}
          <Link href="/privacidade" className="underline">Política de Privacidade</Link>
        </footer>
      </article>
    </main>
  );
}
