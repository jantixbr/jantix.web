# Jantix · web

O web tem três áreas no mesmo projeto Next:

| Área | Rotas | Sessão |
|---|---|---|
| Landing | `/` | nenhuma |
| Gestão do dono | `/entrar`, `/inicio`, `/configuracoes` | conta (e-mail e senha, AS-13) |
| Telas grandes | `/tv`, `/tv/parear` | aparelho pareado (TV-09, RG-31) |

Visual: tema "Brasa sob controle" (`jantix.docs/web/theme.ts`) em `tailwind.config.ts`. Inter no texto, Baloo 2 ExtraBold
nos títulos e números. Botão principal grafite; brasa só como destaque.

## Sessões

As duas sessões passam pelo BFF (`app/api/auth/[action]/route.ts`). O backend devolve o refresh token; o BFF guarda num
cookie HttpOnly (`Path=/api/auth`, `SameSite=Strict`, `Secure` em produção) e o navegador só recebe o access token,
que fica em memória.

| Sessão | Cookie do refresh | Marca (legível) | Ações do BFF |
|---|---|---|---|
| Conta do dono | `jx_rt` | `jx_signed=1` | `login`, `refresh`, `establishment`, `logout` |
| Aparelho pareado | `jx_dev` | `jx_paired=1` | `device-pair`, `device-refresh`, `device-unpair` |

- O refresh é serializado entre abas (Web Locks) e o token novo é avisado às outras abas (BroadcastChannel), um canal
  por sessão (`lib/session/refreshLock.ts`). O backend trata reuso de refresh token como roubo.
- `components/session/session-provider.tsx` restaura a sessão no carregamento, renova antes de expirar e em 401, e
  limpa tudo quando o refresh é recusado (aparelho desligado em Configurações → Aparelhos, por exemplo).
- O middleware só redireciona (gestão sem `jx_signed` → `/entrar`; `/tv` sem `jx_paired` → `/tv/parear`) e bloqueia
  `/api/v1/auth/*` no proxy. Quem protege os dados é a API.
- Menus e telas leem as permissões do token (`perms`) só para esconder o que a função não usa (RG-02).

## Tempo real

`lib/realtime/useOperationHub.ts` liga a tela ao hub `/hubs/operation` direto na API (`NEXT_PUBLIC_HUB_URL`;
o rewrite do Next não repassa WebSocket). O hub só avisa (`changed`); a tela busca o estado pela API.
Com o hub de pé, o polling de apoio roda a cada 30 s; sem ele, a cada 5 s, e a tela mostra "Atualizando a cada 5 s".

## Pesagem no balcão

`/pesagem` (permissão `floor.weighing`), para o tablet ao lado da balança. A balança já desconta o prato; não há
integração com ela.

- O atendente digita o número da comanda que o cliente mostra e o peso do visor (os dígitos entram pela direita, como
  na balança: 5, 4, 0 → 0,540 kg). O teclado na tela e o teclado físico funcionam (Enter avança e lança).
- A comanda é consultada enquanto se digita (`GET /floor/comandas/{n}/tab`): aberta, livre (a conta abre com a
  pesagem, se a pessoa puder abrir conta) ou inexistente.
- O valor vem do preço do quilo do produto de pesagem (Configurações › Salão) e serve para conferir com o visor.
- Lança com `POST /floor/comandas/{n}/weighings`, tara zero. O caixa recebe pelo hub (`tab`).
- Últimas pesagens do dia da casa, de todos os aparelhos (`GET /floor/weighings`, inclusive canceladas), e as pesagens
  da comanda consultada, com "Cancelar". As duas se atualizam pelo hub (`tab`, `comandas`); sem hub, a cada 5 s.
- "Abrir este aparelho direto na Pesagem" guarda a página inicial do aparelho (`lib/session/home.ts`). Sem ela, pelo PIN:
  quem opera o caixa cai no Caixa; quem só pesa, na Pesagem.

Cancelamento de item (`components/caixa/cancel-item-dialog.tsx`, `POST /floor/items/{id}/cancel`): motivo obrigatório,
vai para a auditoria. Sem `floor.items.cancel`, pede o PIN de quem tem. Usado na Pesagem e no extrato do Caixa.

## Telas grandes

- `/tv/parear`: digita o código de 6 dígitos gerado em Configurações → Aparelhos (vale 10 min).
- `/tv`: abre pela sessão do aparelho. TV de estação (`dkind=station`, estação do pareamento):
  - churrasqueira (`grill`): um card por pedido em "Colocar na brasa" (botão "Iniciar") e depois em "Na brasa" (botão "Pronto") (TV-01 a TV-08);
  - cozinha e outras: Na fila → Preparando → Pronto, com "Começar", "Pronto" e "Retirado" (TV-10 a TV-12).
  - O botão move o pedido inteiro, só os itens daquela estação (`POST /floor/orders/{id}/status`).
  - Tempo amarelo na atenção e borda vermelha no atraso, pelos minutos de Configurações (TV-04, EQ-18).
- Painel do cliente (`dkind=ready_display`): só números, "Na brasa" e "Pronto! Pode retirar" (TV-13 a TV-17).

## Mapa de telas por lote

| Lote | Telas |
|---|---|
| 1 (feito) | Login do dono, escolha do estabelecimento, Início, Configurações (telas grandes e aparelhos), TVs e pareamento |
| 2 | Caixa: computador do caixa pareado com PIN (AS-34), comandas, turno, pagamento, dividir, histórico |
| 7 | Pesagem no balcão (tablet ao lado da balança) e cancelamento de item no web |
| 3 | Cardápio, estoque (produção ES-28+), compras, financeiro, relatórios, equipe |
| 4 | Assinatura, cadastro, esqueci minha senha |
