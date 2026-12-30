import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Política de Privacidade", description: "Quais dados a Jantix guarda, para que usa e como exercer os seus direitos pela LGPD.", alternates: { canonical: "/privacidade" } };

/** AS-02b. Texto preliminar: passar por revisão jurídica antes do lançamento (ver jantix.docs/alteracoes/11). */
export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de Privacidade" version="2026-12">
      <p>Esta política explica quais dados a Jantix guarda, para quê e quais são os seus direitos pela Lei Geral de Proteção de Dados (LGPD).</p>

      <h2>1. O que guardamos</h2>
      <ul>
        <li>Da conta: nome do responsável, e-mail, WhatsApp e a senha (guardada só como código, nunca em texto).</li>
        <li>Do restaurante: nome, CPF ou CNPJ, horários, configurações e a forma de pagamento da assinatura (do cartão, só os últimos números).</li>
        <li>Da equipe: nome, função e PIN (também guardado só como código).</li>
        <li>Da operação: comandas, pedidos, pagamentos, caixa, estoque, compras e despesas, com quem lançou e quando.</li>
        <li>Técnicos: aparelho, endereço IP e horários de acesso, para segurança e para registrar os aceites.</li>
      </ul>

      <h2>2. Para que usamos</h2>
      <ul>
        <li>Fazer o sistema funcionar para o seu restaurante.</li>
        <li>Cobrar a assinatura e avisar sobre pagamentos.</li>
        <li>Proteger a conta (por exemplo, limitar tentativas de login) e registrar ações sensíveis, como cancelamentos e descontos.</li>
        <li>Dar suporte quando você pedir.</li>
      </ul>

      <h2>3. Com quem compartilhamos</h2>
      <p>
        Só com quem ajuda a prestar o serviço: a empresa de pagamentos (para a cobrança), o serviço de hospedagem e o de envio de e-mail.
        Não vendemos dados.
      </p>

      <h2>4. Seus direitos</h2>
      <ul>
        <li>Saber quais dados temos, corrigir, pedir cópia ou a exclusão.</li>
        <li>Revogar o consentimento. Alguns dados, como os de cobrança, precisam ser guardados pelo prazo da lei.</li>
      </ul>
      <p>
        Para exercer esses direitos, escreva para <a href="mailto:suporte@jantix.com.br" className="font-semibold underline">suporte@jantix.com.br</a>.
      </p>

      <h2>5. Segurança e prazo</h2>
      <p>
        Os dados de cada restaurante ficam separados dos demais no banco e trafegam com criptografia. Depois do cancelamento, guardamos os dados
        pelo tempo exigido por lei e depois os apagamos.
      </p>
    </LegalPage>
  );
}
