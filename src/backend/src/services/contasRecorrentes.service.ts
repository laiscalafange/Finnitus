import type { Prisma, TipoRecebimentoConta } from "../../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../utils/errors.js";
import { obterDiaFinanceiro } from "./gestaoFinanceira.totais.js";

export type TipoConta = "receita" | "despesa";

export type OperacaoConta =
  | { tipo: "baixa"; valorRealizado: number; dataRealizada: Date }
  | { tipo: "editar"; nome: string; valorPrevisto: number; dia: number; observacao: string | null; tipoRecebimento: TipoRecebimentoConta | null }
  | { tipo: "encerrar" };

type Conta = {
  dataInicio: Date;
  competencia_fim: string | null;
  valor: Prisma.Decimal;
  status: "PAGA" | "RECEBIDA" | "PENDENTE";
  frequencia: string;
};

function deslocarMes(competencia: string, quantidade: number): string {
  const data = new Date(`${competencia}-01T00:00:00Z`);
  data.setUTCMonth(data.getUTCMonth() + quantidade);
  return data.toISOString().slice(0, 7);
}

export function validarDataRealizada(valor: unknown): Date {
  if (typeof valor !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(valor)) {
    throw new HttpError(400, "Informe uma data válida para a baixa.");
  }
  const data = new Date(`${valor}T00:00:00Z`);
  if (!Number.isFinite(data.valueOf()) || data.toISOString().slice(0, 10) !== valor || valor > obterDiaFinanceiro()) {
    throw new HttpError(400, "A data da baixa deve ser válida e não pode ser futura.");
  }
  return data;
}

export async function operarContaRecorrente(
  idUsuario: number,
  tipo: TipoConta,
  id: number,
  competencia: string,
  operacao: OperacaoConta,
) {
  return prisma.$transaction(async (tx) => {
    // Todas as alterações na mesma conta usam o bloqueio do lançamento original.
    const [conta] = tipo === "receita" ? await tx.$queryRaw<Conta[]>`
      SELECT "data_recebimento" AS "dataInicio", "competencia_fim", "status", "valor", "frequencia"
      FROM "Receita" WHERE "id_Receita" = ${id} AND "id_Usuario" = ${idUsuario} FOR UPDATE
    ` : await tx.$queryRaw<Conta[]>`
      SELECT "data_vencimento" AS "dataInicio", "competencia_fim", "status", "valor", "frequencia"
      FROM "Despesa" WHERE "id_Despesa" = ${id} AND "id_Usuario" = ${idUsuario} FOR UPDATE
    `;
    if (!conta || conta.frequencia !== "MENSAL") {
      throw new HttpError(404, "Conta recorrente não encontrada.");
    }

    const inicio = conta.dataInicio.toISOString().slice(0, 7);
    if (competencia < inicio || (conta.competencia_fim && competencia > conta.competencia_fim)) {
      throw new HttpError(409, "A conta não está ativa nesse mês.");
    }

    const origem = tipo === "receita" ? { id_Receita: id } : { id_Despesa: id };
    const ultimaBaixa = await tx.competenciaConta.findFirst({
      where: { ...origem, registradaEm: { not: null } },
      orderBy: { competencia: "desc" },
      select: { competencia: true },
    });

    if (operacao.tipo === "baixa") {
      const temBaixa = await tx.competenciaConta.findFirst({
        where: { ...origem, competencia, registradaEm: { not: null } },
        select: { id: true },
      });
      if (temBaixa || (competencia === inicio && conta.status !== "PENDENTE")) {
        throw new HttpError(409, "Já existe uma baixa para essa conta nesse mês.");
      }

      const vigencia = await tx.competenciaConta.findFirst({
        where: { ...origem, competencia: { lte: competencia }, alteradaEm: { not: null } },
        orderBy: { competencia: "desc" },
        select: { valorPrevisto: true },
      });
      const baixa = {
        dataRealizada: operacao.dataRealizada,
        valorRealizado: operacao.valorRealizado,
        valorPrevistoBaixa: vigencia?.valorPrevisto ?? conta.valor,
        registradaEm: new Date(),
      };
      const where = tipo === "receita"
        ? { id_Receita_competencia: { id_Receita: id, competencia } }
        : { id_Despesa_competencia: { id_Despesa: id, competencia } };
      return tx.competenciaConta.upsert({ where, create: { ...origem, ...baixa, competencia }, update: baixa });
    }

    const ultimoPago = ultimaBaixa?.competencia ?? (conta.status !== "PENDENTE" ? inicio : null);
    const desde = ultimoPago && ultimoPago >= competencia ? deslocarMes(ultimoPago, 1) : competencia;

    if (operacao.tipo === "editar") {
      if (conta.competencia_fim && desde > conta.competencia_fim) {
        throw new HttpError(409, "Não há meses em aberto para editar nessa conta.");
      }
      const vigencia = {
        nome: operacao.nome,
        dia: operacao.dia,
        valorPrevisto: operacao.valorPrevisto,
        observacao: operacao.observacao,
        tipoRecebimento: operacao.tipoRecebimento,
        alteradaEm: new Date(),
      };
      const where = tipo === "receita"
        ? { id_Receita_competencia: { id_Receita: id, competencia: desde } }
        : { id_Despesa_competencia: { id_Despesa: id, competencia: desde } };
      const salva = await tx.competenciaConta.upsert({ where, create: { ...origem, ...vigencia, competencia: desde }, update: vigencia });
      return { aPartirDe: desde, vigencia: salva };
    }

    const fim = deslocarMes(desde, -1);
    if (fim < inicio) {
      if (tipo === "receita") await tx.receita.delete({ where: { id_Receita: id, id_Usuario: idUsuario } });
      else await tx.despesa.delete({ where: { id_Despesa: id, id_Usuario: idUsuario } });
      return { aPartirDe: desde, removida: true };
    } else if (!conta.competencia_fim || fim < conta.competencia_fim) {
      if (tipo === "receita") await tx.receita.update({ where: { id_Receita: id, id_Usuario: idUsuario }, data: { competencia_fim: fim } });
      else await tx.despesa.update({ where: { id_Despesa: id, id_Usuario: idUsuario }, data: { competencia_fim: fim } });
    }
    return { aPartirDe: desde, competenciaFim: conta.competencia_fim && conta.competencia_fim < fim ? conta.competencia_fim : fim };
  });
}
