import { Icon } from "@/components/landing/icon";
import { ButtonLink, Container, Eyebrow, Lead, SectionTitle } from "@/components/landing/ui";
import { faq, features, links, pains, plan, segments, steps } from "@/lib/landing";

const card = "rounded-3xl bg-white p-7 ring-1 ring-gray-500";

export function Pains() {
  return (
    <section className="bg-gray-200 py-20 sm:py-24">
      <Container className="flex flex-col gap-10">
        <div className="flex flex-col gap-3.5">
          <Eyebrow tone="muted">O dia a dia sem a Jantix</Eyebrow>
          <SectionTitle>Quem toca restaurante conhece esse estresse.</SectionTitle>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pains.map((p) => (
            <li key={p.title} className={`${card} flex flex-col gap-3`}>
              <Icon name={p.icon} size={26} className="text-gray-700" />
              <h3 className="text-lg font-bold">{p.title}</h3>
              <p className="leading-relaxed text-gray-700">{p.text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="como-funciona" className="py-24 sm:py-28">
      <Container className="flex flex-col gap-10">
        <div className="flex flex-col gap-3.5">
          <Eyebrow>Como funciona</Eyebrow>
          <SectionTitle>A comanda conecta tudo.</SectionTitle>
          <Lead>Do pedido ao pagamento, cada passo alimenta o próximo. Ninguém precisa anotar a mesma coisa duas vezes.</Lead>
        </div>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className={`${card} flex flex-col gap-3.5`}>
              <div className="flex items-center justify-between">
                <span className="font-jx-display text-5xl leading-none text-signal-500">{i + 1}</span>
                <Icon name={s.icon} size={26} />
              </div>
              <h3 className="text-xl font-bold">{s.title}</h3>
              <p className="leading-relaxed text-gray-700">{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-signal-100 px-6 py-5">
          <Icon name="box" size={26} className="text-signal-500" />
          <p className="flex-[1_1_24rem] text-[17px] leading-relaxed">
            <strong>E nos bastidores:</strong> cada venda dá baixa no estoque, o que está acabando entra na lista de compras e o
            faturamento atualiza na hora.
          </p>
        </div>
      </Container>
    </section>
  );
}

export function Features() {
  return (
    <section id="recursos" className="bg-gray-200 py-24 sm:py-28">
      <Container className="flex flex-col gap-10">
        <div className="flex flex-col gap-3.5">
          <Eyebrow>Recursos</Eyebrow>
          <SectionTitle>Tudo o que o restaurante precisa. Nada que complique.</SectionTitle>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <li key={f.title} className="flex gap-4 rounded-3xl bg-white p-6 ring-1 ring-gray-500 lg:flex-col">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-signal-100 text-signal-500">
                <Icon name={f.icon} />
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-lg font-bold">{f.title}</h3>
                <p className="text-[15px] leading-relaxed text-gray-700">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function Origin() {
  return (
    <section className="py-24 sm:py-28">
      <Container className="grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-4">
          <Eyebrow>Nossa origem</Eyebrow>
          <SectionTitle>Nasceu dentro de uma jantinha de verdade.</SectionTitle>
          <Lead>
            A Jantix foi criada para tirar o peso da gestão das costas de um dono de restaurante que só queria cuidar da comida e
            dos clientes. Cada tela foi pensada para ser simples para quem não gosta de sistema.
          </Lead>
        </div>
        <div className="flex flex-col gap-4">
          <span className="text-[15px] font-semibold text-gray-700">Feita para</span>
          <ul className="flex flex-wrap gap-2.5">
            {segments.map((s) => (
              <li key={s} className="rounded-full bg-white px-5 py-3 text-[17px] font-semibold ring-1 ring-inset ring-gray-500">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

export function Pricing() {
  return (
    <section id="preco" className="bg-black-800 py-24 text-gray-100 sm:py-28">
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-4">
          <Eyebrow tone="light">Preço</Eyebrow>
          <SectionTitle className="text-gray-100">Um plano. Tudo incluso. Preço fixo.</SectionTitle>
          <Lead tone="light">
            Sem taxa por pedido, sem taxas escondidas e sem complexidade. Você sabe exatamente quanto vai pagar todo mês.
          </Lead>
        </div>
        <div className="flex w-full max-w-md flex-col gap-6 justify-self-start rounded-[2rem] bg-black-700 p-8 ring-1 ring-inset ring-black-600 lg:justify-self-end">
          <div className="flex items-center justify-between">
            <span className="font-jx-display text-2xl">{plan.name}</span>
            <span className="rounded-full bg-signal-400 px-3 py-1 text-sm font-semibold text-black-800">Tudo incluso</span>
          </div>
          <p className="flex items-baseline gap-2">
            <span className="font-jx-display text-7xl leading-none">{plan.price}</span>
            <span className="text-lg text-gray-550">{plan.period}</span>
          </p>
          <ul className="flex flex-col gap-3">
            {plan.includes.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[17px]">
                <Icon name="check" size={20} strokeWidth={2.5} className="mt-0.5 shrink-0 text-signal-400" />
                {item}
              </li>
            ))}
          </ul>
          <ButtonLink href={links.signup} variant="brasa" size="lg" icon="arrow">
            Assinar agora
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}

export function Faq() {
  return (
    <section id="duvidas" className="py-24 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_2fr]">
        <div className="flex flex-col gap-3.5">
          <Eyebrow>Dúvidas</Eyebrow>
          <SectionTitle>Perguntas frequentes</SectionTitle>
        </div>
        <div className="flex flex-col gap-3">
          {faq.map((item, i) => (
            <details key={item.q} open={i === 0} className="group rounded-2xl bg-white px-6 ring-1 ring-gray-500">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-bold">
                {item.q}
                <Icon name="plus" size={20} className="shrink-0 text-gray-700 transition-transform group-open:rotate-45" />
              </summary>
              <p className="pb-5 leading-relaxed text-gray-700">{item.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="pb-24 sm:pb-28">
      <Container>
        <div className="flex flex-col items-center gap-5 rounded-[2.25rem] bg-signal-100 px-6 py-14 text-center sm:px-10">
          <Icon name="flame" size={40} className="text-signal-500" />
          <SectionTitle>Sua cozinha produz. A Jantix organiza.</SectionTitle>
          <Lead>Comece hoje e feche o próximo turno com as contas no lugar.</Lead>
          <ButtonLink href={links.signup} size="lg" icon="arrow">
            Assinar por R$ 120/mês
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
