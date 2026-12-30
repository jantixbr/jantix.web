import type { ReactNode } from "react";
import { Icon } from "@/components/landing/icon";
import { Badge, ButtonLink, Container, Lead } from "@/components/landing/ui";
import { links } from "@/lib/landing";

/**
 * Prévia ilustrativa do produto (valores de exemplo).
 * A animação (globals.css, `jx-hero-*`) conta a noite em ciclo: o coração fica pronto, a comanda 27 acende na TV,
 * a conta fecha e o faturamento sobe. No celular o quadro é compacto, para caber na primeira tela. Sem animação (movimento reduzido), fica a cena parada.
 */
function ProductPreview() {
  const week = [42, 51, 45, 60, 91, 100, 67];
  return (
    <div
      className="jx-hero order-1 grid gap-2.5 rounded-3xl bg-black-800 p-3 sm:grid-cols-2 sm:gap-4 sm:rounded-[2rem] sm:p-7 lg:order-none"
      role="img"
      aria-label="Prévia da Jantix: comanda no celular, painel da TV e faturamento do dia"
    >
      <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 sm:rounded-3xl sm:p-5">
        <div className="flex items-center justify-between">
          <span className="font-jx-display text-2xl">Comanda 27</span>
          <span className="flex size-8 items-center justify-center rounded-full bg-signal-500 text-sm font-bold text-white">C</span>
        </div>
        <Row label="2 × Espetinho de carne" className="hidden sm:flex">
          <Badge className="bg-support-green/10 text-support-green">Pronto</Badge>
        </Row>
        <Row label="1 × Coração" divided>
          <span className="grid justify-items-end">
            <Badge className="jx-hero-before bg-signal-200 text-signal-700 [grid-area:1/1]">Na brasa</Badge>
            <Badge className="jx-hero-after bg-support-green/10 text-support-green opacity-0 [grid-area:1/1]">Pronto</Badge>
          </span>
        </Row>
        <Row label="Prato no quilo" divided className="hidden sm:flex">
          <span className="font-semibold">0,540 kg</span>
        </Row>
        <span className="jx-hero-press mt-auto hidden min-h-11 items-center justify-center rounded-xl bg-black-800 text-sm font-bold text-white sm:flex">
          Fechar conta
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-col sm:gap-4">
        <div className="flex flex-col gap-3 rounded-2xl bg-black-700 p-3 sm:rounded-3xl sm:p-5">
          <span className="text-xs font-bold uppercase tracking-wider text-signal-400">Painel da TV</span>
          <div className="flex flex-1 gap-1.5 sm:flex-none sm:gap-2">
            {[7, 27].map((n) => (
              <span key={n} className="relative flex min-h-[3.25rem] flex-1 items-center justify-center rounded-xl bg-black-600 font-jx-display text-xl text-gray-100 sm:text-2xl">
                {n}
                {n === 27 && (
                  <span className="jx-hero-ready absolute inset-0 flex items-center justify-center rounded-xl bg-support-green text-white opacity-0">
                    {n}
                  </span>
                )}
              </span>
            ))}
            <span className="flex min-h-[3.25rem] flex-1 items-center justify-center rounded-xl bg-support-green font-jx-display text-xl text-white sm:text-2xl">12</span>
          </div>
          <span className="hidden text-sm text-gray-550 sm:block">Verde = pronto para retirar</span>
        </div>

        <div className="flex flex-1 flex-col gap-2 rounded-2xl bg-white p-3 sm:rounded-3xl sm:p-5">
          <span className="text-[11px] font-semibold text-gray-700 sm:text-sm">Faturamento de hoje</span>
          <span className="grid font-jx-display text-2xl leading-none sm:text-4xl">
            <span className="jx-hero-total-old opacity-0 [grid-area:1/1]">R$ 2.810</span>
            <span className="jx-hero-total-new [grid-area:1/1]">R$ 2.870</span>
          </span>
          <div className="mt-auto flex h-8 items-end gap-1 sm:h-14 sm:gap-1.5">
            {week.map((h, i) => (
              <span
                key={i}
                className={`flex-1 origin-bottom rounded-t-md rounded-b-sm ${i === week.length - 1 ? "jx-hero-today bg-signal-500" : "jx-hero-bar bg-gray-500"}`}
                style={{ height: `${h}%`, animationDelay: i === week.length - 1 ? undefined : `${i * 80}ms` }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children, divided, className = "flex" }: { label: string; children: ReactNode; divided?: boolean; className?: string }) {
  return (
    <div className={`${className} items-center justify-between gap-3 text-sm ${divided ? "border-t border-gray-200 pt-2.5" : ""}`}>
      <span>{label}</span>
      {children}
    </div>
  );
}

export function Hero() {
  return (
    <section className="pb-16 pt-8 sm:py-20 lg:py-24">
      {/* Até lg, a coluna de texto vira `contents`: a prévia (order-1) fica entre o título e o texto (order-2). */}
      <Container className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div className="contents lg:flex lg:flex-col lg:items-start lg:gap-6">
          {/* A frase de cima faz parte do h1: é ela que diz ao Google o que a Jantix é. */}
          <h1 className="contents lg:flex lg:flex-col lg:items-start lg:gap-6">
            <Badge className="justify-self-start !whitespace-normal bg-signal-100 px-3 max-sm:px-2.5 max-sm:text-[11px] py-1.5 text-sm text-signal-700">
              <Icon name="flame" size={16} />
              Sistema para jantinhas, espetinhos, restaurantes e marmitarias
            </Badge>{" "}
            <span className="block font-jx-display text-[clamp(2.75rem,6vw,4.5rem)] leading-[0.98] tracking-tight text-balance">
              Muito mais que pedidos. <span className="text-signal-500">Gestão de verdade.</span>
            </span>
          </h1>
          <Lead className="order-2 lg:order-none">Comandas, churrasqueira, caixa, estoque e financeiro em um só lugar. Sua cozinha produz. A Jantix organiza.</Lead>
          <div className="order-2 flex flex-wrap gap-3 lg:order-none">
            <ButtonLink href={links.signup} size="lg" icon="arrow">
              Assinar por R$ 120/mês
            </ButtonLink>
            <ButtonLink href="#como-funciona" size="lg" variant="ghost">
              Ver como funciona
            </ButtonLink>
          </div>
          <p className="order-2 text-[15px] text-gray-700 lg:order-none">Preço fixo. Sem taxa por pedido. Sem taxas escondidas.</p>
        </div>
        <ProductPreview />
      </Container>
    </section>
  );
}
