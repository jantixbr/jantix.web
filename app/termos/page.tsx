import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Termos de Uso", description: "Regras de uso da Jantix: conta e acesso, plano de R$ 120 por mês, teste grátis de 14 dias, cobrança e cancelamento.", alternates: { canonical: "/termos" } };

/** AS-02b. Texto preliminar: passar por revisão jurídica antes do lançamento (ver jantix.docs/alteracoes/11). */
export default function TermosPage() {
  return (
    <LegalPage title="Termos de Uso" version="2026-12">
      <p>
        Estes termos valem para quem assina a Jantix, o sistema de gestão para jantinhas e restaurantes (comandas, telas da cozinha e da
        churrasqueira, pesagem, caixa, estoque, compras e financeiro). Ao criar a conta, você concorda com eles.
      </p>

      <h2>1. Conta e acesso</h2>
      <ul>
        <li>A conta é do responsável pelo restaurante, que entra com e-mail e senha e responde pelo que é feito nela.</li>
        <li>Funcionários entram no app com um PIN criado pelo dono. Guarde e troque os PINs quando alguém sair da equipe.</li>
        <li>Os aparelhos da casa (TVs, celulares, computador do caixa) são pareados com um código e podem ser desligados em Configurações.</li>
      </ul>

      <h2>2. Plano, teste e cobrança</h2>
      <ul>
        <li>O plano custa R$ 120 por mês, com tudo incluso. Os primeiros 14 dias são de teste grátis.</li>
        <li>A cobrança é mensal, no mesmo dia do mês da assinatura, pela forma de pagamento escolhida (Pix, cartão ou boleto).</li>
        <li>Com o pagamento pendente por 7 dias, a conta é pausada: dá para ver os dados e pagar, mas não lançar pedidos novos.</li>
        <li>Você pode cancelar quando quiser. O cancelamento vale no fim do mês já pago e pode ser desfeito até lá.</li>
      </ul>

      <h2>3. Uso correto</h2>
      <ul>
        <li>Use a Jantix só para a gestão do seu restaurante e de acordo com a lei.</li>
        <li>Os números de vendas, caixa e estoque dependem do que é lançado. Confira o fechamento do caixa e os relatórios.</li>
        <li>A Jantix não substitui o sistema fiscal: a emissão de nota ou cupom fiscal continua com você.</li>
      </ul>

      <h2>4. Seus dados</h2>
      <p>
        Os dados do restaurante são seus. Tratamos as informações conforme a <a href="/privacidade" className="font-semibold underline">Política de
        Privacidade</a> e a Lei Geral de Proteção de Dados (LGPD).
      </p>

      <h2>5. Disponibilidade e mudanças</h2>
      <ul>
        <li>Trabalhamos para manter o sistema no ar. Paradas programadas são avisadas com antecedência sempre que possível.</li>
        <li>Quando estes termos mudarem, avisamos e pedimos um novo aceite.</li>
      </ul>
    </LegalPage>
  );
}
