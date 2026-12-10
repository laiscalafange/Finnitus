# Finnitus

**Aplicativo de planejamento financeiro pessoal**, desenvolvido como Trabalho de Conclusão de Curso do Técnico em Desenvolvimento de Sistemas da ETEC Jaraguá, em 2026.

O Finnitus ajuda jovens com renda própria e trabalhadores a responder a uma pergunta do dia a dia: **depois de pagar as próximas contas, quanto consigo guardar para a minha meta?**

O aplicativo reúne movimentações, vencimentos e reservas para que a pessoa possa planejar o mês e rever suas escolhas quando surgir um imprevisto.

[Conheça o projeto](https://finnitus-site.onrender.com/) · [Baixe o APK para Android](https://expo.dev/artifacts/eas/DgUXG5OFCB-x6sixUbF0aWyRq8YSgvPxKMfvGW2tCNs.apk)

## O que dá para fazer

| Recurso | Como usar |
| --- | --- |
| Gestão financeira | Registrar receitas e despesas e criar categorias que façam sentido para a própria rotina. |
| Calendário | Consultar os compromissos de cada dia e filtrar os eventos financeiros para acompanhar vencimentos. |
| Dashboard | Alternar entre semana e mês para acompanhar entradas, gastos e economia no período. |
| Metas e reserva | Definir um objetivo, registrar aportes e retiradas e consultar o histórico para acompanhar o progresso. |
| Plano B | Registrar um imprevisto, consultar sugestões para reorganizar o orçamento e revisitar os planos anteriores. |

## Como o projeto funciona

A interface foi desenvolvida em **React Native com Expo**. O Expo Router organiza a navegação entre as telas.

Quando a pessoa registra uma despesa, o aplicativo envia os dados à API REST em **Node.js, Express e TypeScript**. A API usa **Prisma** para gravar a movimentação em **PostgreSQL**.

Na versão apresentada no TCC, a API foi hospedada no Render e o banco no Neon.

| Diretório | Conteúdo |
| --- | --- |
| [src/app](./src/app) | Telas e rotas do aplicativo |
| [src/features](./src/features) | Componentes e lógica das funcionalidades |
| [src/shared](./src/shared) | Componentes e constantes compartilhados |
| [src/backend](./src/backend) | API e testes do back-end |
| [src/backend/prisma](./src/backend/prisma) | Modelo de dados e migrações do banco |

## Executar localmente

Tenha Git, Node.js, npm e um banco PostgreSQL de desenvolvimento disponível.

A API e o aplicativo são iniciados em terminais separados.

### 1. Preparar a API

```bash
git clone https://github.com/laiscalafange/Finnitus.git
cd Finnitus/src/backend
npm install
```

Copie o arquivo [src/backend/.env.example](./src/backend/.env.example) para um arquivo chamado `.env` na mesma pasta.

Preencha `DATABASE_URL` com a URL do seu banco de desenvolvimento e `JWT_SECRET` com uma chave aleatória de pelo menos 32 caracteres.

Para testar fluxos que enviam e-mail, configure também um dos provedores indicados no arquivo de exemplo.

Ainda em `src/backend`, aplique as migrações, gere o cliente Prisma e inicie a API:

```bash
npx prisma migrate deploy
npm run generate
npm run dev
```

Por padrão, a API escuta na porta `3333`.

### 2. Abrir o aplicativo

Em outro terminal, abra a pasta raiz `Finnitus` e execute:

```bash
npm install
```

Crie um arquivo `.env` nessa pasta com o endereço da API.

Para usar o navegador no mesmo computador:

```dotenv
EXPO_PUBLIC_API_URL=http://localhost:3333
```

Inicie a versão web:

```bash
npm run web
```

Para testar em um celular Android conectado à mesma rede, troque `localhost` pelo IP local do computador no arquivo `.env`.

Com o ambiente Android configurado e o dispositivo conectado para depuração, execute na raiz:

```bash
npm run android
```

<details>
<summary>Configurar o login com Google</summary>

Use o mesmo ID de cliente OAuth do tipo **Aplicativo da Web** em `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` no aplicativo e em `GOOGLE_CLIENT_ID` na API.

Para o teste no navegador, cadastre a origem do aplicativo nas origens JavaScript autorizadas do Google Cloud e em `CORS_ORIGINS` no back-end.

No Android, cadastre o nome do pacote e a impressão digital SHA-1 do certificado que assina a compilação.

No iOS, configure também `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` e `GOOGLE_IOS_URL_SCHEME`.

Teste o login no celular com uma compilação nativa.

Quem já usa e-mail e senha pode vincular sua conta em **Configurações → Conta Google**.

</details>

## Equipe

| Integrante | Atuação no TCC |
| --- | --- |
| Laís | Gestão do projeto, desenvolvimento do back-end e integração com o aplicativo |
| Julia | Desenvolvimento do back-end |
| Giovana | Documentação e desenvolvimento do front-end |
| Evelyn | Prototipação e desenvolvimento do front-end |

**Orientação:** Prof. Robson

**Instituição:** ETEC Jaraguá

**Curso:** Técnico em Desenvolvimento de Sistemas

**Ano:** 2026
