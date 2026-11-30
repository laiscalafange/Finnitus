import type { Prisma } from "../../generated/prisma/client.js";

type BancoMovimentacoes = Pick<Prisma.TransactionClient, "receita" | "despesa" | "competenciaConta">;

const dataEmSaoPaulo = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
});

export function obterDiaFinanceiro(data = new Date()): string {
  return dataEmSaoPaulo.format(data);
}

export async function somarMovimentacoesRealizadas(
  banco: BancoMovimentacoes,
  idUsuario: number,
  inicio: Date,
  fim: Date,
) {
  const periodo = { gte: inicio, lt: fim };
  const [receitas, despesas, baixasReceita, baixasDespesa] = await Promise.all([
    banco.receita.aggregate({
      where: { id_Usuario: idUsuario, status: "RECEBIDA", data_recebimento: periodo },
      _sum: { valor: true },
    }),
    banco.despesa.aggregate({
      where: {
        id_Usuario: idUsuario,
        status: "PAGA",
        OR: [
          { data_pagamento: periodo },
          { data_pagamento: null, data_vencimento: periodo },
        ],
      },
      _sum: { valor: true },
    }),
    banco.competenciaConta.aggregate({
      where: { dataRealizada: periodo, receita: { id_Usuario: idUsuario } },
      _sum: { valorRealizado: true },
    }),
    banco.competenciaConta.aggregate({
      where: { dataRealizada: periodo, despesa: { id_Usuario: idUsuario } },
      _sum: { valorRealizado: true },
    }),
  ]);

  return {
    receitas: Number(receitas._sum.valor ?? 0) + Number(baixasReceita._sum.valorRealizado ?? 0),
    despesas: Number(despesas._sum.valor ?? 0) + Number(baixasDespesa._sum.valorRealizado ?? 0),
  };
}

type PrevisaoMensal = {
  data: Date;
  valor: Prisma.Decimal;
  status: string;
  competencia_fim: string | null;
  competencias: Array<{
    competencia: string;
    dia: number | null;
    valorPrevisto: Prisma.Decimal | null;
    registradaEm: Date | null;
  }>;
};

function somarPrevisoesMensais(itens: PrevisaoMensal[], inicio: Date, fim: Date): number {
  let total = 0;
  const mesInicial = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), 1));

  for (const item of itens) {
    const primeiroMes = item.data.toISOString().slice(0, 7);
    const baixas = new Set(item.competencias.filter((mes) => mes.registradaEm).map((mes) => mes.competencia));
    const vigencias = item.competencias.filter((mes) => mes.valorPrevisto !== null).reverse();

    for (const mes = new Date(mesInicial); mes < fim; mes.setUTCMonth(mes.getUTCMonth() + 1)) {
      const competencia = mes.toISOString().slice(0, 7);
      if (competencia < primeiroMes || (item.competencia_fim && competencia > item.competencia_fim)) continue;
      if (baixas.has(competencia) || (competencia === primeiroMes && item.status !== "PENDENTE")) continue;

      const vigencia = vigencias.find((versao) => versao.competencia <= competencia);
      const ano = mes.getUTCFullYear();
      const mesDoAno = mes.getUTCMonth();
      const ultimoDia = new Date(Date.UTC(ano, mesDoAno + 1, 0)).getUTCDate();
      const dia = Math.min(vigencia?.dia ?? item.data.getUTCDate(), ultimoDia);
      const dataPrevista = new Date(Date.UTC(ano, mesDoAno, dia));
      if (dataPrevista >= inicio && dataPrevista < fim) total += Number(vigencia?.valorPrevisto ?? item.valor);
    }
  }
  return total;
}

export async function somarMovimentacoesPendentes(
  banco: BancoMovimentacoes,
  idUsuario: number,
  inicio: Date,
  fim: Date,
) {
  const periodo = { gte: inicio, lt: fim };
  const competenciaInicial = inicio.toISOString().slice(0, 7);
  const competenciaFinal = fim.toISOString().slice(0, 7);
  const recorrentes = {
    id_Usuario: idUsuario,
    frequencia: "MENSAL" as const,
    OR: [{ competencia_fim: null }, { competencia_fim: { gte: competenciaInicial } }],
  };
  const camposRecorrentes = {
    valor: true,
    status: true,
    competencia_fim: true,
    competencias: {
      where: { competencia: { lte: competenciaFinal } },
      select: { competencia: true, dia: true, valorPrevisto: true, registradaEm: true },
      orderBy: { competencia: "asc" as const },
    },
  } as const;
  const outrasFrequencias = {
    id_Usuario: idUsuario,
    status: "PENDENTE" as const,
    frequencia: { not: "MENSAL" as const },
  };

  const [receitas, despesas, receitasRecorrentes, despesasRecorrentes] = await Promise.all([
    banco.receita.aggregate({ where: { ...outrasFrequencias, data_recebimento: periodo }, _sum: { valor: true } }),
    banco.despesa.aggregate({ where: { ...outrasFrequencias, data_vencimento: periodo }, _sum: { valor: true } }),
    banco.receita.findMany({
      where: { ...recorrentes, data_recebimento: { lt: fim } },
      select: { ...camposRecorrentes, data_recebimento: true },
    }),
    banco.despesa.findMany({
      where: { ...recorrentes, data_vencimento: { lt: fim } },
      select: { ...camposRecorrentes, data_vencimento: true },
    }),
  ]);

  return {
    receitas: Number(receitas._sum.valor ?? 0) + somarPrevisoesMensais(
      receitasRecorrentes.map((item) => ({ ...item, data: item.data_recebimento })), inicio, fim,
    ),
    despesas: Number(despesas._sum.valor ?? 0) + somarPrevisoesMensais(
      despesasRecorrentes.map((item) => ({ ...item, data: item.data_vencimento })), inicio, fim,
    ),
  };
}
