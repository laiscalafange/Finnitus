import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";

const bancoDeTeste = process.env.FINNITUS_TEST_DATABASE_URL;

test("contas recorrentes persistem edições, baixas e encerramento por competência", {
  skip: !bancoDeTeste && "Configure FINNITUS_TEST_DATABASE_URL com um banco de teste migrado.",
}, async (t) => {
  process.env.DATABASE_URL = bancoDeTeste;
  process.env.JWT_SECRET = randomUUID();
  const { default: app } = await import("../src/Servidor/app.js");
  const { prisma } = await import("../src/lib/prisma.js");
  const { criarSessao } = await import("../src/services/sessao.service.js");
  const ids: number[] = [];
  const servidor = app.listen(0, "127.0.0.1");
  t.after(async () => {
    await new Promise<void>((resolve, reject) => servidor.close((erro) => erro ? reject(erro) : resolve()));
    const where = { id_Usuario: { in: ids } };
    try {
      await prisma.$transaction([
        prisma.receita.deleteMany({ where }),
        prisma.despesa.deleteMany({ where }),
        prisma.usuario.deleteMany({ where }),
      ]);
    } finally {
      await prisma.$disconnect();
    }
  });

  await once(servidor, "listening");
  const endereco = servidor.address();
  assert.ok(endereco && typeof endereco !== "string");

  async function criarUsuario() {
    const usuario = await prisma.usuario.create({ data: {
      Unome: "Teste de recorrência",
      Uemail: `${randomUUID()}@teste.invalid`,
      Udata_cadastro: new Date(),
      UTipo: "usuario",
    } });
    ids.push(usuario.id_Usuario);
    const token = await prisma.$transaction((tx) => criarSessao(tx, usuario.id_Usuario, usuario.tokenVersion, "Teste"));
    return { id: usuario.id_Usuario, token };
  }

  const [titular, outraConta] = await Promise.all([criarUsuario(), criarUsuario()]);
  async function chamar(metodo: string, caminho: string, status: number, dados?: object, token = titular.token) {
    const resposta = await fetch(`http://127.0.0.1:${endereco.port}${caminho}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: dados && JSON.stringify(dados),
    });
    assert.equal(resposta.status, status, `${metodo} ${caminho}`);
    return resposta.json();
  }

  const id = 1_800_000_000;
  const padrao = { id_Usuario: titular.id, tipo: "FIXA", frequencia: "MENSAL", status: "PENDENTE" } as const;
  const dataInicial = new Date("2024-01-31");
  await Promise.all([
    prisma.receita.create({ data: { ...padrao, id_Receita: id, descricao: "Renda", valor: 100, data_recebimento: dataInicial } }),
    prisma.despesa.create({ data: { ...padrao, id_Despesa: id, descricao: "Conta", valor: 50, data_vencimento: dataInicial } }),
  ]);

  const rota = `/contas-recorrentes/receita/${id}`;
  const edicao = { nome: "Renda atualizada", valor: 125, dia: 31, tipoRecebimento: "integral" };
  await chamar("PUT", `${rota}/2024-02`, 404, edicao, outraConta.token);
  await chamar("PUT", `${rota}/2024-02`, 200, edicao);
  const previsto = await chamar("GET", "/dashboard?data=2024-02-29", 200);
  assert.equal(previsto.resumo.receitas.pendentes, 125);
  const baixa = { dataRealizada: "2024-02-29", valorRealizado: 130 };
  const confirmada = await chamar("POST", `${rota}/2024-02/baixa`, 201, baixa);
  assert.equal(Number(confirmada.valorPrevistoBaixa), 125);
  await chamar("POST", `${rota}/2024-02/baixa`, 409, baixa);
  const alterada = await chamar("PUT", `${rota}/2024-02`, 200, { ...edicao, valor: 150 });
  assert.equal(alterada.aPartirDe, "2024-03");

  const dashboard = await chamar("GET", "/dashboard?data=2024-02-29", 200);
  assert.equal(dashboard.resumo.receitas.recebidas, 130);
  assert.equal(dashboard.resumo.receitas.pendentes, 0);
  assert.equal(dashboard.resumo.despesas.pendentes, 50);

  const encerrada = await chamar("DELETE", `${rota}/2024-02`, 200);
  assert.equal(encerrada.competenciaFim, "2024-02");
  const receitas = await chamar("GET", "/receitas", 200);
  assert.equal(receitas[0].competencia_fim, "2024-02");
  assert.equal(Number(receitas[0].competencias[0].valorRealizado), 130);
  const despesas = await chamar("GET", "/despesas", 200);
  assert.equal(despesas[0].competencias.length, 0);
  assert.equal(despesas[0].competencia_fim, null);
  const marco = await chamar("GET", "/dashboard?data=2024-03-31", 200);
  assert.equal(marco.resumo.receitas.pendentes, 0);
  assert.equal(marco.resumo.despesas.pendentes, 50);
});
