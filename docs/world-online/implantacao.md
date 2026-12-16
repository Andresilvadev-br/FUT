# BRASFC World Online · Implantação (feita pelo dono)

Nenhuma credencial fica no repositório. Estes passos são feitos pelo dono, na própria conta.

## 1. Cloudflare

1. Assine o **Workers Paid** (US$ 5/mês). O plano gratuito não roda a simulação; veja `arquitetura.md` §3.
2. Instale e entre na conta:

   ```bash
   cd server && npm install
   npx wrangler login
   ```

3. Crie o banco:

   ```bash
   npx wrangler d1 create brasfc-world
   ```

   Copie o `database_id` impresso para `server/wrangler.toml`. Esse id não é segredo, mas fica na sua cópia de implantação.
4. Crie o bucket de imagens:

   ```bash
   npx wrangler r2 bucket create brasfc-world-media
   ```

5. Aplique as migrações:

   ```bash
   npx wrangler d1 migrations apply brasfc-world --remote
   ```

## 2. Google (opcional: as contas com usuário e senha já funcionam sem isto)

1. Configure a tela de consentimento OAuth com o nome BRASFC, os escopos `openid`, `email` e `profile`, e a política de privacidade.
2. Crie um **ID do cliente OAuth do tipo "Aplicativo da Web"**:
   - origens JavaScript autorizadas: a URL pública da API (página `/entrar`) e o site/PWA;
   - o mesmo ID serve para o fluxo do exe e do APK, porque o login acontece no navegador, na página `/entrar`.
3. Preencha em `wrangler.toml`. Client ID não é segredo:
   - `GOOGLE_CLIENT_IDS = "<id-web>"`
   - `GOOGLE_CLIENT_ID_WEB = "<id-web>"`

Sempre preencha também:
- `ALLOWED_ORIGINS = "https://brasfc.pages.dev"`
- `PUBLIC_URL = "https://<sua-api>"`

## 3. Publicar a API

```bash
npx wrangler deploy
```

Teste com `GET /v1/health`. O jogo só passa a usar o online depois da sua aprovação e de uma release.
