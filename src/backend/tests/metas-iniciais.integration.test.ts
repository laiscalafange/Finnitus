import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";

const bancoDeTeste = process.env.FINNITUS_TEST_DATABASE_URL;

test("metas iniciais persistem seleção e exigem configuração antes de movimentar", {
  skip: !bancoDeTeste && "Configure FINNITUS_TEST_DATABASE_URL com um banco de teste migrado.",
}, async (t) => {
  process.env.DATABASE_URL = bancoDeTeste;
  process.env.JWT_SECRET = randomUUID();
  const { default: app } = await import("../src/Servidor/app.js");
  const { prisma } = await import("../src/lib/prisma.js");
  const { criarSessao } = await import("../src/services/sessao.service.js");

  const servidor = app.listen(0, "127.0.0.1");
  const ids: number[] = [];
  t.after(async () => {
    try {
      await new Promise<void>((resolve) => servidor.close(() => resolve()));
      const where = { id_Usuario: { in: ids } };
      await prisma.$transaction([
        prisma.meta.deleteMany({ where }),
        prisma.usuario.deleteMany({ where }),
      ]);
    } finally {
      await prisma.$disconnect();
    }
  });
  await once(servidor, "listening");
  const endereco = servidor.address();
  assert.ok(endereco && typeof endereco !== "string");
  const base = `http://127.0.0.1:${endereco.port}`;

  async function novaConta() {
    const usuario = await prisma.usuario.create({
      data: {
        Unome: "Teste de metas iniciais",
        Uemail: `${randomUUID()}@teste.invalid`,
        Udata_cadastro: new Date(),
        UTipo: "usuario",
      },
    });
    ids.push(usuario.id_Usuario);
    return prisma.$transaction((tx) =>
      criarSessao(tx, usuario.id_Usuario, usuario.tokenVersion, "Teste"),
    );
  }

  const titular = await novaConta();
  const outraConta = await novaConta();

  async function chamar(
    caminho: string,
    status: number,
    { metodo = "GET", token = titular, corpo }: { metodo?: string; token?: string; corpo?: object } = {},
  ) {
    const resposta = await fetch(`${base}${caminho}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    assert.equal(resposta.status, status);
    return resposta.json();
  }

  const iniciais = "/metas/iniciais";
  assert.deepEqual(await chamar(iniciais, 200), { metas: [] });

  const primeiraSelecao = await chamar(iniciais, 201, {
    metodo: "POST",
    corpo: { nomes: ["  Aprender violão  ", "aprender violão", "Viagem"] },
  });
  assert.equal(primeiraSelecao.metas.length, 2);
  const [personalizada, viagem] = primeiraSelecao.metas;
  assert.equal(personalizada.Mnome, "Aprender violão");
  assert.equal(personalizada.Mconfigurada, false);

  await chamar(iniciais, 201, {
    metodo: "POST", token: outraConta, corpo: { nomes: [], removerIds: [personalizada.id_Meta] },
  });
  const aposOutraConta = await chamar(iniciais, 200);
  assert.equal(aposOutraConta.metas.length, 2);

  const caminhoMeta = `/metas/${personalizada.id_Meta}`;
  for (const tipo of ["aportes", "retiradas"]) {
    await chamar(`${caminhoMeta}/${tipo}`, 400, { metodo: "POST", corpo: { valor: 5 } });
  }
  const rascunho = await chamar(caminhoMeta, 200);
  assert.equal(rascunho.Mstatus, "EM_ANDAMENTO");
  assert.equal(rascunho.Mvalor_atual, 0);

  await chamar(caminhoMeta, 200, { metodo: "PUT", corpo: { valorObjetivo: 50 } });
  await chamar(`${caminhoMeta}/aportes`, 201, { metodo: "POST", corpo: { valor: 5 } });
  await chamar(iniciais, 201, {
    metodo: "POST",
    corpo: { nomes: ["Comprar um livro"], removerIds: [personalizada.id_Meta, viagem.id_Meta] },
  });
  assert.equal((await chamar(iniciais, 200)).metas[0].Mnome, "Comprar um livro");
  assert.equal((await chamar(caminhoMeta, 200)).Mvalor_atual, 5);
  await chamar(`/metas/${viagem.id_Meta}`, 404);
});
