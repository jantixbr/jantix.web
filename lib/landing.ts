import type { IconName } from "@/components/landing/icon";

/** Para onde levam os botões. Ajuste quando as rotas do app existirem. */
export const links = {
  signup: "/cadastro",
  login: "/entrar",
} as const;

export const plan = {
  name: "Plano Jantix",
  price: "R$ 120",
  period: "/mês",
  includes: [
    "Pedidos e comandas",
    "Monitor da churrasqueira e painel do cliente",
    "Pesagem",
    "Caixa com Pix, dinheiro e cartão",
    "Estoque e lista de compras",
    "Financeiro e relatórios",
  ],
} as const;

export const nav = [
  { label: "Como funciona", href: "#como-funciona" },
  { label: "Recursos", href: "#recursos" },
  { label: "Preço", href: "#preco" },
  { label: "Dúvidas", href: "#duvidas" },
] as const;

type Item = { icon: IconName; title: string; text: string };

export const pains: Item[] = [
  {
    icon: "receipt",
    title: "Comanda de papel que some",
    text: "Pedido anotado errado, conta somada na calculadora e cliente esperando no caixa.",
  },
  {
    icon: "box",
    title: "Carne acaba no meio do turno",
    text: "Ninguém sabe quanto tem de espeto até abrir o freezer.",
  },
  {
    icon: "cash",
    title: "Dinheiro entra, mas não sobra",
    text: "No fim do mês, a dúvida: o restaurante deu lucro ou não?",
  },
  {
    icon: "cart",
    title: "Lista de compras de cabeça",
    text: "Quem vai ao mercado esquece metade e volta duas vezes.",
  },
];

export const steps: Item[] = [
  {
    icon: "phone",
    title: "O garçom lança no celular",
    text: "Abre a comanda pelo número e marca os espetinhos com um toque.",
  },
  {
    icon: "flame",
    title: "A churrasqueira vê na TV",
    text: "Cada pedido aparece na tela, com o tempo de espera. Ficou pronto, um toque.",
  },
  {
    icon: "tv",
    title: "O cliente acompanha no painel",
    text: "O número da comanda fica verde quando é hora de retirar.",
  },
  {
    icon: "cash",
    title: "O caixa fecha em segundos",
    text: "Prato pesado, espetinhos e bebidas já estão somados. Pix, dinheiro ou cartão.",
  },
];

export const features: Item[] = [
  {
    icon: "receipt",
    title: "Pedidos e comandas",
    text: "Comandas numeradas, pedidos pelo celular, histórico de cada cliente.",
  },
  {
    icon: "flame",
    title: "Churrasqueira e painel",
    text: "Fila de espetinhos na TV e painel para o cliente saber quando está pronto.",
  },
  { icon: "scale", title: "Pesagem", text: "Digite o peso e o valor do prato entra direto na comanda." },
  { icon: "cash", title: "Caixa", text: "Fecha a conta com Pix, dinheiro ou cartão e libera a comanda." },
  {
    icon: "box",
    title: "Estoque e compras",
    text: "Baixa automática a cada venda e lista de compras pronta.",
  },
  {
    icon: "chart",
    title: "Financeiro e relatórios",
    text: "Receitas, despesas, faturamento, mais vendidos e quanto sobrou no mês.",
  },
  {
    icon: "users",
    title: "Equipe",
    text: "Cada funcionário entra com o próprio PIN e vê só o que precisa.",
  },
  {
    icon: "monitor",
    title: "Celular, computador e TV",
    text: "Cada função na tela certa: garçom no celular, gestão no computador.",
  },
];

export const segments = ["Jantinhas", "Pequenos restaurantes", "Marmitarias", "Delivery", "Lanchonetes"];

export const faq = [
  {
    q: "Tem taxa por pedido?",
    a: "Não. O valor é fixo: R$ 120 por mês, sem taxas escondidas.",
  },
  {
    q: "Serve para o meu tipo de negócio?",
    a: "A Jantix foi feita para jantinhas, pequenos restaurantes, marmitarias e operações de delivery.",
  },
  {
    q: "Em quais aparelhos funciona?",
    a: "O garçom usa o celular, a gestão fica no computador e a churrasqueira e o painel do cliente aparecem na TV.",
  },
  {
    q: "Como eu começo?",
    a: "Você assina, informa quantas comandas usa, cadastra o cardápio, o estoque inicial e a equipe. A configuração é guiada, passo a passo.",
  },
  {
    q: "Preciso entender de tecnologia?",
    a: "Não. As telas têm letras grandes, botões fáceis de tocar e uma decisão por vez.",
  },
];
