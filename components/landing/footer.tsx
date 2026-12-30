import Link from "next/link";

import { Logo } from "@/components/logo";
import { Container } from "@/components/landing/ui";
import { nav } from "@/lib/landing";

export function Footer() {
  return (
    <footer className="bg-black-800 py-12 text-gray-100">
      <Container className="flex flex-wrap items-center justify-between gap-8">
        <div className="flex flex-col gap-3">
          <Logo variant="dark" className="h-8 w-auto self-start" />
          <p className="text-[15px] text-gray-550">Tecnologia simples para quem empreende com sabor.</p>
        </div>
        <nav aria-label="Rodapé" className="flex flex-wrap items-center gap-6 text-[15px]">
          {nav.map((item) => (
            <a key={item.href} href={item.href} className="hover:text-signal-400">
              {item.label}
            </a>
          ))}
          <Link href="/termos" className="hover:text-signal-400">Termos de Uso</Link>
          <Link href="/privacidade" className="hover:text-signal-400">Privacidade</Link>
          <span className="text-gray-550">jantix.com.br</span>
        </nav>
      </Container>
    </footer>
  );
}
