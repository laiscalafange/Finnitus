import { assertOwnedCategory } from "./ownership.service.js";
import { notificarReceitaCriada, notificarReceitaRecebida } from "./notificacoes.gatilhos.js";
import { prisma } from "../lib/prisma.js";
import type { TipoRecebimentoConta } from "../../generated/prisma/client.js";
import { HttpError } from "../utils/errors.js";

export async function criarReceita(dados: {
  id_Usuario: number;
  id_Categoria?: number | null;
  id_CategoriaPersonalizada?: number | null;
  descricao: string;
  valor: number;
  data_recebimento: string;
  tipo: "FIXA" | "VARIAVEL";
  status: "RECEBIDA" | "PENDENTE";
  frequencia: "UNICA" | "SEMANAL" | "QUINZENAL" | "MENSAL" | "ANUAL";
  observacao?: string;
}) {
  return prisma.$transaction(async (tx) => {
    await assertOwnedCategory(tx, dados.id_Usuario, dados.id_CategoriaPersonalizada, "RECEITA");
    const receita = await tx.receita.create({
      data: {
        id_Usuario: dados.id_Usuario,
        id_Categoria: dados.id_Categoria,
        id_CategoriaPersonalizada: dados.id_CategoriaPersonalizada,
        descricao: dados.descricao,
        valor: dados.valor,
        data_recebimento: new Date(dados.data_recebimento),
        tipo: dados.tipo,
        status: dados.status,
        frequencia: dados.frequencia,
        observacao: dados.observacao,
      },
    });
    await notificarReceitaCriada(tx, receita);
    return receita;
  });
}

export async function listarReceitas(id_Usuario: number) {
  return prisma.receita.findMany({
    where: { id_Usuario },
    include: {
      competencias: { orderBy: { competencia: "asc" } },
      Categoria: { select: { nome: true } },
      CategoriaPersonalizada: { select: { nome: true } },
    },
    orderBy: { data_recebimento: "asc" },
  });
}

export async function buscarReceita(
  id_Receita: number,
  id_Usuario: number
) {
  return prisma.receita.findFirst({
    where: {
      id_Receita,
      id_Usuario,
    },
  });
}

export async function atualizarReceita(
  id_Receita: number,
  id_Usuario: number,
  dados: {
    id_Categoria?: number | null;
    id_CategoriaPersonalizada?: number | null;
    descricao?: string;
    valor?: number;
    data_recebimento?: string;
    tipo?: "FIXA" | "VARIAVEL";
    frequencia?: "UNICA" | "SEMANAL" | "QUINZENAL" | "MENSAL" | "ANUAL";
    status?: "RECEBIDA" | "PENDENTE";
    observacao?: string | null;
    tipo_recebimento?: TipoRecebimentoConta | null;
  }
) {
  const tipoRecebimento = dados.tipo_recebimento;
  if (tipoRecebimento != null && tipoRecebimento !== "integral" && tipoRecebimento !== "parcial" && tipoRecebimento !== "adiantamento") {
    throw new HttpError(400, "Informe um tipo de recebimento válido.");
  }
  return prisma.$transaction(async (tx) => {
    await assertOwnedCategory(tx, id_Usuario, dados.id_CategoriaPersonalizada, "RECEITA");
    // Usa o status imediatamente anterior à alteração, inclusive em requisições concorrentes.
    const [anterior] = await tx.$queryRaw<{ status: "RECEBIDA" | "PENDENTE" }[]>`
      SELECT "status" FROM "Receita"
      WHERE "id_Receita" = ${id_Receita} AND "id_Usuario" = ${id_Usuario}
      FOR UPDATE
    `;
    if (!anterior) return null;

    const receita = await tx.receita.update({
      where: { id_Receita, id_Usuario },
      data: {
        id_Categoria: dados.id_Categoria,
        id_CategoriaPersonalizada: dados.id_CategoriaPersonalizada,
        descricao: dados.descricao,
        valor: dados.valor,
        data_recebimento: dados.data_recebimento
          ? new Date(dados.data_recebimento)
          : undefined,
        tipo: dados.tipo,
        frequencia: dados.frequencia,
        status: dados.status,
        observacao: dados.observacao,
        tipo_recebimento: tipoRecebimento,
      },
    });
    if (anterior.status === "PENDENTE" && receita.status === "RECEBIDA") {
      await notificarReceitaRecebida(tx, receita);
    }
    return receita;
  });
}

export async function excluirReceita(
  id_Receita: number,
  id_Usuario: number
) {
  const existente = await buscarReceita(id_Receita, id_Usuario);

  if (!existente) {
    return null;
  }

  const removido = await prisma.receita.deleteMany({
    where: { id_Receita, id_Usuario },
  });
  return removido.count === 1 ? existente : null;
}
