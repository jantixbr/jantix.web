# Jantix · web (Next.js 14 + Tailwind)

Landing (`/`), gestão do dono (`/entrar`, `/inicio`, `/configuracoes` e as demais), telas grandes da casa (`/tv`) e a área da equipe da Jantix (`/admin`, só superadmin; veja o README do core) no mesmo projeto.
Arquitetura, sessões e mapa de telas: [`docs/app-web.md`](docs/app-web.md). Especificação de produto: `jantix.docs/web`.

## Rodar

```bash
cp .env.example .env.local   # nunca commitar .env*: o repositório é público
npm install
npm run dev
```

Com a API local (`jantix.docker`) em `http://localhost:5203/v1`. A origem do web precisa estar em `CORS_ORIGINS` da API
para o hub das telas (`/v1/hubs/operation`).

## Produção

```bash
docker build -t jantix-web \
  --build-arg NEXT_PUBLIC_SITE_URL=https://www.jantix.com.br \
  --build-arg NEXT_PUBLIC_HUB_URL=https://<api>/v1/hubs/operation \
  --build-arg API_URL=https://<api>/v1 .
docker run -p 3000:3000 -e API_URL=https://<api>/v1 jantix-web   # o BFF lê API_URL em runtime
```

A imagem roda como usuário não-root na porta 3000. `NEXT_PUBLIC_*` e `API_URL` (rewrite, CSP) são lidas no build.

## Variáveis

- `NEXT_PUBLIC_SITE_URL`: URL canônica (metadata, sitemap, robots; ver `lib/site.ts`). Fora de produção, o `robots.txt` bloqueia tudo.
- `API_URL`: backend terminando em `/v1`. De servidor: proxy `/api/v1` e BFF `/api/auth`.
- `NEXT_PUBLIC_HUB_URL`: hub SignalR direto na API. Sem ela, as TVs atualizam por polling a cada 5 s.
- `NEXT_PUBLIC_BILLING_PROVIDER`: `mock` (padrão) mostra o cartão de teste na troca da forma de pagamento.
- `NEXT_PUBLIC_SUPPORT_URL`: link do "Falar com o suporte" da conta pausada; sem ela, `mailto:suporte@jantix.com.br`.

## Verificar

```bash
npm run typecheck && npm run lint && npm run build
```
