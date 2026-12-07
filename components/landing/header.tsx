import Link from "next/link";
import { Logo } from "@/components/logo";
import { Icon } from "@/components/landing/icon";
import { ButtonLink, Container } from "@/components/landing/ui";
import { links, nav } from "@/lib/landing";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-gray-500 bg-white/90 backdrop-blur">
      <Container className="flex min-h-[4.5rem] items-center justify-between gap-4">
        <Link href="/" aria-label="Jantix, página inicial" className="shrink-0">
          <Logo className="h-7 w-auto sm:h-8" />
        </Link>

        <nav aria-label="Seções" className="hidden items-center gap-8 md:flex">
          {nav.map((item) => (
            <a key={item.href} href={item.href} className="py-2 text-[15px] font-medium text-black-800 hover:text-signal-600">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link href={links.login} className="hidden px-3 py-3 text-[15px] font-semibold text-black-800 hover:text-signal-600 sm:inline-block">
            Entrar
          </Link>
          <ButtonLink href={links.signup}>Assinar</ButtonLink>

          {/* Menu do celular: sem JavaScript, usando <details> */}
          <details className="group relative md:hidden">
            <summary
              aria-label="Abrir menu"
              className="flex size-12 cursor-pointer list-none items-center justify-center rounded-xl ring-1 ring-inset ring-gray-500"
            >
              <Icon name="menu" />
            </summary>
            <nav
              aria-label="Seções"
              className="absolute right-0 mt-2 flex w-56 flex-col rounded-2xl bg-white p-2 shadow-lg ring-1 ring-gray-500"
            >
              {nav.map((item) => (
                <a key={item.href} href={item.href} className="rounded-xl px-4 py-3 font-medium hover:bg-gray-200">
                  {item.label}
                </a>
              ))}
              <Link href={links.login} className="rounded-xl px-4 py-3 font-semibold hover:bg-gray-200">
                Entrar
              </Link>
            </nav>
          </details>
        </div>
      </Container>
    </header>
  );
}
