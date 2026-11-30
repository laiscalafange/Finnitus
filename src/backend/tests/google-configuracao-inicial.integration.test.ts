import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import { LoginTicket, OAuth2Client } from "google-auth-library";

const bancoDeTeste = process.env.FINNITUS_TEST_DATABASE_URL;

test("contas Google novas retomam a configuração e contas existentes podem ser vinculadas", {
  skip: !bancoDeTeste && "Configure FINNITUS_TEST_DATABASE_URL com um banco de teste migrado.",
}, async (t) => {
  process.env.DATABASE_URL = bancoDeTeste;
  process.env.JWT_SECRET = randomUUID();
  process.env.GOOGLE_CLIENT_ID = "finnitus-teste.apps.googleusercontent.com";
  const emailNovo = `${randomUUID()}@gmail.com`;
  const emailExistente = `${randomUUID()}@gmail.com`;
  const senhaTeste = "SenhaSomenteDeTeste123!";

  t.mock.method(OAuth2Client.prototype, "verifyIdToken", async ({ idToken, audience }) => {
    assert.equal(audience, process.env.GOOGLE_CLIENT_ID);
    const email = idToken === "google-novo" ? emailNovo : emailExistente;
    return new LoginTicket(undefined, {
      iss: "https://accounts.google.com",
      sub: email,
      aud: process.env.GOOGLE_CLIENT_ID!,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      email,
      email_verified: true,
      name: "Conta de teste",
    });
  });

  const { default: app } = await import("../src/Servidor/app.js");
  const { prisma } = await import("../src/lib/prisma.js");
  const servidor = app.listen(0, "127.0.0.1");
  t.after(async () => {
    try {
      await new Promise<void>((resolve, reject) => {
        servidor.close((erro) => erro ? reject(erro) : resolve());
      });
      await prisma.usuario.deleteMany({ where: { Uemail: { in: [emailNovo, emailExistente] } } });
    } finally {
      await prisma.$disconnect();
    }
  });

  await once(servidor, "listening");
  const endereco = servidor.address();
  assert.ok(endereco && typeof endereco !== "string");

  async function chamar(metodo: string, rota: string, status: number, corpo?: object, token?: string) {
    const resposta = await fetch(`http://127.0.0.1:${endereco.port}${rota}`, {
      method: metodo,
      headers: {
        ...(corpo && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: corpo && JSON.stringify(corpo),
    });
    const resultado = await resposta.json();
    assert.equal(resposta.status, status, JSON.stringify(resultado));
    return resultado;
  }

  const aceites = { maiorDeIdade: true, leuTermos: true };
  const nova = await chamar("POST", "/auth/google", 200, { ...aceites, idToken: "google-novo" });
  assert.equal(nova.isNewUser, true);
  assert.equal(nova.user.googleVinculado, true);
  assert.equal(nova.user.etapaConfiguracaoInicial, "FINANCAS");

  const avancada = await chamar("PATCH", "/me/configuracao-inicial", 200, { etapa: "FINANCAS" }, nova.token);
  assert.equal(avancada.user.etapaConfiguracaoInicial, "RESERVA");
  const tentativaRepetida = await chamar("PATCH", "/me/configuracao-inicial", 200, { etapa: "FINANCAS" }, nova.token);
  assert.equal(tentativaRepetida.user.etapaConfiguracaoInicial, "RESERVA");
  const retorno = await chamar("POST", "/auth/google", 200, { ...aceites, idToken: "google-novo" });
  assert.equal(retorno.user.etapaConfiguracaoInicial, "RESERVA");
  for (const etapa of ["RESERVA", "METAS", "VISAO"]) {
    await chamar("PATCH", "/me/configuracao-inicial", 200, { etapa }, retorno.token);
  }
  const concluida = await chamar("GET", "/me", 200, undefined, retorno.token);
  assert.equal(concluida.user.etapaConfiguracaoInicial, null);

  await chamar("POST", "/auth/register", 201, {
    ...aceites, name: "Conta por e-mail", email: emailExistente, password: senhaTeste,
  });
  const existente = await chamar("POST", "/auth/login", 200, {
    ...aceites, email: emailExistente, password: senhaTeste,
  });
  assert.equal(existente.user.googleVinculado, false);
  await chamar("POST", "/auth/google", 409, { ...aceites, idToken: "google-existente" });
  const vinculada = await chamar("POST", "/me/google", 200, {
    idToken: "google-existente", currentPassword: senhaTeste,
  }, existente.token);
  assert.equal(vinculada.user.id, existente.user.id);
  assert.equal(vinculada.user.googleVinculado, true);
  assert.ok(!Object.hasOwn(vinculada.user, "googleId"));
  const loginVinculado = await chamar("POST", "/auth/google", 200, { ...aceites, idToken: "google-existente" });
  assert.equal(loginVinculado.user.id, existente.user.id);
});
