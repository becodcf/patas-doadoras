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
2. **Banco:** no SQL Editor, rode em ordem os arquivos de `supabase/migrations` em um projeto vazio: `0001`, `0002`, `0003` e `0004`.
3. **Login:** em Authentication > Sign In / Providers > Email, deixe "Confirm email" **desligado** e o tamanho mínimo da senha em 8. O projeto não envia e-mails.
4. **Chaves:** a URL e a chave publishable (pública por natureza) ficam em `web/.env.production`, usado na publicação. Para rodar no seu computador, crie `web/.env.local` (modelo em `web/.env.example`). Nunca use a chave `secret` nem a `service_role`.
5. **Abrir:** `npm --prefix web run dev -- --port 5174`.
6. **Administrador:** crie a sua conta no site, troque o e-mail em `supabase/producao.sql` e rode o arquivo no SQL Editor.

### O que muda sem envio de e-mails
- A conta é por e-mail e senha, e ninguém confirma se o e-mail é da pessoa. Por isso, o e-mail sozinho nunca dá acesso de administrador, e toda clínica precisa ser aprovada pela curadoria.
- O chamado aparece no site, e a clínica avisa pelo WhatsApp os tutores que autorizaram (ela aperta o botão e envia; nada sai sozinho).
- Quem esquecer a senha precisa falar com a equipe. Não há recuperação automática.

### Publicar (Cloudflare, ligada ao GitHub)
Em Workers & Pages, crie uma aplicação importando este repositório. A cada `git push` na `main`, a Cloudflare compila e publica de novo. A configuração fica em `web/wrangler.jsonc`.

| Campo | Demonstração | Site real |
|---|---|---|
| Nome do projeto | `patas-doadoras` | `patas-doadoras-real` |
| Root directory | `web` | `web` |
| Build command | `npm run build:demo` | `npm run build` |
| Deploy command | `npx wrangler deploy --name patas-doadoras` | `npx wrangler deploy --name patas-doadoras-real` |

Atenção: no plano grátis o Supabase pausa projetos após 7 dias sem atividade. Confira o painel antes de apresentar.

## Testes das regras
`npm install` e `npm test` na raiz (110 verificações do SQL). Fluxo completo no navegador: `python test/e2e-demo.py` (instruções no arquivo).
