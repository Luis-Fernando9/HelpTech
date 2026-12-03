# HelpTech — Sistema de gerenciamento de chamados de TI

React + Vite (front-end) · Node.js + Express (API) · PostgreSQL (banco).

```
helptech/
├── database/schema.sql     # tabelas + dados de exemplo
├── server/                 # API (porta 3001)
│   ├── .env.example        # copie para .env
│   └── src/ index.js, db.js, criar-admin.js
└── client/                 # React + Vite (porta 5173)
    └── src/ App.jsx, Auth.jsx, pages.jsx, api.js, styles.css
```

## Passo 1 — Instalar as ferramentas
1. **Node.js 20+** (nodejs.org, versão LTS). Confira: `node -v`.
2. **PostgreSQL 15+** (postgresql.org/download). Na instalação, anote a **senha do usuário `postgres`** e mantenha a porta `5432`. Ele já traz o **pgAdmin** (interface gráfica).
3. **VS Code**, com esta pasta aberta (`File > Open Folder`).

## Passo 2 — Criar o banco de dados (aprendendo como funciona)
Um banco relacional guarda dados em **tabelas** (linhas = registros, colunas = campos).
- **PRIMARY KEY (PK):** identifica cada linha (ex.: `id_chamado`).
- **FOREIGN KEY (FK):** liga uma tabela a outra (ex.: `chamados.id_usuario` aponta para `usuarios`). É assim que o sistema sabe de quem é cada chamado.
- **CHECK / DEFAULT:** regras do próprio banco. Em `usuarios.tipo`, o padrão é `'solicitante'` e só são aceitos três valores.

Escolha **uma** das formas:

**A) Pelo pgAdmin (visual)**
1. Abra o pgAdmin e conecte ao servidor com a senha do `postgres`.
2. Botão direito em *Databases > Create > Database*, nome `helptech`.
3. Botão direito no banco `helptech > Query Tool`, abra `database/schema.sql` (ícone de pasta) e clique em ▶ (Execute).
4. Em *Schemas > public > Tables* devem aparecer 5 tabelas: `instituicoes`, `setores`, `usuarios`, `chamados`, `atendimentos`.

**B) Pelo terminal**
```bash
psql -U postgres -c "CREATE DATABASE helptech;"
psql -U postgres -d helptech -f database/schema.sql
```

Relações: `instituicoes 1─N setores` · `instituicoes 1─N usuarios` · `usuarios 1─N chamados` · `chamados 1─N atendimentos` (histórico).
Diferenças para a Figura 4 do projeto: o papel de técnico agora é a coluna `usuarios.tipo` (em vez de uma tabela `tecnicos`), e o equipamento é um campo de texto do chamado. É mais simples e atende ao que o sistema faz hoje.

## Passo 3 — Configurar e iniciar a API
```bash
cd server
cp .env.example .env      # no Windows: copy .env.example .env
```
Abra o `.env` e ajuste: `DATABASE_URL` (troque `SUA_SENHA` pela senha do postgres), `JWT_SECRET` (qualquer frase longa) e os dados do administrador (`ADMIN_EMAIL`, `ADMIN_SENHA`).
```bash
npm install
npm run admin             # cria (ou promove) o primeiro administrador
npm run dev               # API em http://localhost:3001
```
Se aparecer `API HelpTech em http://localhost:3001`, está funcionando.

## Passo 4 — Iniciar o front-end
Em **outro terminal**:
```bash
cd client
npm install
npm run dev               # abra http://localhost:5173
```
O Vite encaminha tudo que começa com `/api` para a porta 3001 (configurado em `vite.config.js`), então não há problema de CORS.

## Passo 5 — Testar o fluxo completo
1. Clique em **Criar uma conta** e escolha uma instituição. A conta nasce como **Solicitante** (o tipo não é enviado pelo navegador; o servidor e o banco impõem o padrão).
2. Abra um chamado. Ele aparece como **Aberto**.
3. Saia e entre com o administrador (e-mail e senha do `.env`). Em **Administração**, mude a conta criada para **Técnico**.
4. Entre como o técnico (ou recarregue a página): **Assumir chamado → Registrar procedimento → Marcar como resolvido**.
5. Entre como solicitante e veja o histórico e a solução.

## Como as peças conversam
`React (pages.jsx)` → `fetch('/api/...')` (api.js, envia o token) → `Express (index.js)` valida token e permissões → `SQL via pg (db.js)` → `PostgreSQL`.
- Senhas são guardadas com **bcrypt** (hash), nunca em texto.
- O login devolve um **JWT**; o servidor consulta o tipo do usuário no banco a cada requisição, então promoções valem na hora.
- As regras de permissão ficam **no servidor** (`auth('administrador')`, `auth('tecnico','administrador')`); esconder botões no React é só conforto.
- Solicitantes só enxergam chamados da própria instituição.

## Rotas da API
| Rota | Quem pode |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | todos |
| `GET /api/instituicoes` | todos |
| `GET/POST /api/chamados`, `GET /api/chamados/:id` | logados |
| `POST /api/chamados/:id/assumir`, `/atendimentos`, `/resolver` | técnico, administrador |
| `GET /api/usuarios`, `PATCH /api/usuarios/:id/tipo`, `POST /api/instituicoes` | administrador |

## Problemas comuns
- `password authentication failed`: senha errada na `DATABASE_URL`.
- `relation "usuarios" does not exist`: o `schema.sql` não foi executado no banco `helptech`.
- Erro de `JWT_SECRET`: o `.env` precisa estar dentro de `server/`.
- Tela com erro de rede: a API (passo 3) não está rodando.

## Próximos passos sugeridos
Redefinição de senha, desativar usuários, paginação, notificações, testes automatizados e publicação (`npm run build` no cliente servido pelo Express ou por um host estático; API e banco em Render/Railway).
