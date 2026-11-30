import {
  DASHBOARD_MOCK,
  ESTATISTICAS_MOCK,
  PLANOB_MOCK,
} from '../../shared/components/Mocks'
import { percentualMeta, type Meta } from '../metasData'
import { valorEfetivo, type ContaDoMes } from '../contas/contasData'
import type {
  EstatisticaResumo,
  EventoResumo,
  PlanoBResumo,
  PlanejamentoResumo,
  ResumoMes,
} from './types'

// "21 de dezembro"
const DATA_EVENTO_FORMAT = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'long',
})

export function obterProximoEvento(eventos: Array<{ nome: string; data: string }>, agora = new Date()): EventoResumo | undefined {
  const eventosFuturos = eventos
    .map(evento => ({ ...evento, dataObjeto: new Date(`${evento.data}T12:00:00`) }))
    .filter(evento => evento.dataObjeto >= agora)
    .sort((a, b) => a.dataObjeto.getTime() - b.dataObjeto.getTime())

  const evento = eventosFuturos[0]
  return evento
    ? { titulo: evento.nome, data: DATA_EVENTO_FORMAT.format(evento.dataObjeto) }
    : undefined
}

export function obterEstatisticasHome(): EstatisticaResumo[] {
  return DASHBOARD_MOCK.estatisticas.semanaAtual.map((valor, index) => ({
    dia: ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][index],
    receitas: ESTATISTICAS_MOCK.semanaAtual[index] ?? valor,
    despesas: ESTATISTICAS_MOCK.semanaPassada[index] ?? 0,
  }))
}

export function obterPlanoBResumo(salario?: number, despesas?: number): PlanoBResumo {
  if (salario !== undefined && despesas !== undefined) {
    return {
      nome: PLANOB_MOCK.status,
      valorAtual: despesas,
      valorMeta: salario,
    }
  }

  const valorMeta = PLANOB_MOCK.limite
  const restanteExistente = DASHBOARD_MOCK.planoB.restante

  return {
    nome: DASHBOARD_MOCK.planoB.status,
    valorAtual: Math.max(0, valorMeta - restanteExistente),
    valorMeta,
  }
}

// Recebe a meta que aparece no card "Metas" da Home (a primeira meta do mês
// em andamento; se não houver, a primeira de longo prazo)
export function obterPlanejamentoHome(meta?: Meta): PlanejamentoResumo | undefined {
  if (!meta) return undefined

  return {
    titulo: meta.nome,
    percentual: percentualMeta(meta),
    faltam: Math.max(0, meta.valorTotal - meta.valorAtual),
    total: meta.valorTotal,
  }
}

// ─────────────────────────────────────────────────────────────
// Funções de mês (receitas, despesas e economia)
// ─────────────────────────────────────────────────────────────

// As contas já incluem a renda e as despesas registradas na configuração inicial.
export function obterResumoMes(
  contas: ContaDoMes[],
  temTransacoes: boolean,
): ResumoMes {
  if (!temTransacoes) return {}

  const total = (tipo: ContaDoMes['tipo']) =>
    contas
      .filter((conta) => conta.tipo === tipo)
      .reduce((soma, conta) => soma + valorEfetivo(conta), 0)

  const receitas = total('entrada')
  const despesas = total('gasto')

  return { receitas, despesas, saldo: receitas - despesas }
}
