# Patas Doadoras (MVP acadêmico)

Banco de doadores de sangue para cães e gatos na RMPA. Regras no Postgres (SQL), front-end React + Vite.

## Testar sem nada instalado na nuvem (modo demo)
```
cd web && npm install && npm run dev:demo
```
O Postgres roda no navegador (PGlite) com o mesmo SQL. Há barra para avançar o relógio e trocar de perfil.
Build estático: `npm run build:demo` (pasta `dist`, ~17 MB) pode ser hospedado como está.

## Rodar de verdade (Supabase)
1. **Projeto:** crie em supabase.com (região São Paulo, se houver). Deixe a Data API ligada.
2. **Banco:** no SQL Editor, rode `supabase/migrations/0001_patas_doadoras.sql` em um projeto vazio e, em seguida, `0002_bancos_e_rotina.sql` (mesma pasta; pode ser repetida sem perder dados). Depois troque o e-mail de administrador em `supabase/producao.sql` e rode também.
3. **Endereços:** Authentication > URL Configuration. Em Redirect URLs adicione `http://localhost:5174/**`. Em Site URL use `http://localhost:5174` e troque pelo endereço final quando publicar (adicione também `https://seu-site/**`).
4. **Chaves:** preencha `web/.env.local` (modelo em `web/.env.example`) com a URL do projeto e a chave publishable.
5. **Abrir:** `npm --prefix web run dev -- --port 5174`.

Mantenha "Confirm email" ligado em Authentication: o papel de administrador e o de clínica são dados pelo e-mail confirmado.

### E-mails de login (necessário para outras pessoas entrarem)
Sem SMTP próprio, o Supabase só envia o link de acesso para membros da equipe do projeto, com limite de 2 por hora. Dá para testar com o seu e-mail; para tutores e clínicas, configure:
1. No Brevo (grátis), confirme um remetente e gere uma chave SMTP.
2. Em Authentication > Emails > SMTP Settings: servidor `smtp-relay.brevo.com`, porta `587`, usuário e chave SMTP do Brevo e o remetente confirmado.

### E-mails de aviso (chamados, fim do descanso)
1. Edge Functions: crie `enviar-email` com o conteúdo de `supabase/functions/enviar-email/index.ts` e **desligue a verificação de JWT**.
2. Secrets: `BREVO_API_KEY` (chave de API, diferente da SMTP), `REMETENTE_EMAIL`, `SITE_URL` e `WEBHOOK_SEGREDO` (um texto longo e aleatório).
3. Database Webhooks: tabela `notificacoes`, evento INSERT, HTTP POST para a URL da função, com o cabeçalho `x-segredo` igual ao `WEBHOOK_SEGREDO`.

### Publicar (Cloudflare, ligada ao GitHub)
Em Workers & Pages, crie uma aplicação importando este repositório. A cada `git push` na `main`, a Cloudflare compila e publica de novo. A configuração fica em `web/wrangler.jsonc`.

| Campo | Demonstração | Site real |
|---|---|---|
| Nome do projeto | `patas-doadoras-demo` | `patas-doadoras` |
| Root directory | `web` | `web` |
| Build command | `npm run build:demo` | `npm run build` |
| Deploy command | `npx wrangler deploy` | `npx wrangler deploy --name patas-doadoras` |
| Variáveis de build | nenhuma | `VITE_SUPABASE_URL` e `VITE_SUPABASE_KEY` (publishable) |

Depois de publicar o site real, coloque o endereço novo no Supabase (Authentication > URL Configuration, Site URL e Redirect URLs com `/**`) e no secret `SITE_URL`.

Atenção: no plano grátis o Supabase pausa projetos após 7 dias sem atividade. Confira o painel antes de apresentar.

## Testes das regras
`npm install` e `npm test` na raiz (101 verificações do SQL). Fluxo completo no navegador: `python test/e2e-demo.py` (instruções no arquivo).
