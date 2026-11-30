
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { useAuth } from "./authContext"

import {
  criarMetaApi,
  listarMetasApi,
  listarHistoricoApi,
  adicionarAporteApi,
  retirarMetaApi,
  cancelarMetaApi,
  reabrirMetaApi,
  atualizarMetaApi,
  type MetaApi,
} from "../services/metasApi"

import {
  type Meta,
  type TipoMeta,
} from './metasData'

import type { TipoTransacao } from './menuMais/types'

import {
  type Baixa,
  type TipoRecebimento,
  type VigenciaConta,
} from './contas/contasData'

import { perfilFinanceiroService } from "../services/perfilFinanceiro"
import { api } from "../services/api";
import { idDaCategoriaNaTela, resolverCategoriaLancamento } from "../services/categoriasPadraoApi";

export type FinanceiroState = {
  rendaFixa?: number
  rendaVariavel?: number
  salario?: number
  despesas?: number
  economiaFutura?: number
  tempoEconomia?: number
}

// Dados da tela Metas > Criação
export type NovaMeta = {
  nome: string
  tipo: TipoMeta
  valorTotal: number
  valorInicial: number
  dataLimite?: string
}

export type StatusReceita = "RECEBIDA" | "PENDENTE";
export type StatusDespesa = "PAGA" | "PENDENTE";

export type TipoCadastro = "FIXA" | "VARIAVEL";

export type FormaPagamento =
  | "DINHEIRO"
  | "PIX"
  | "DEBITO"
  | "CREDITO"
  | "BOLETO";

export type Transacao = {
  id: string
  idBanco: number
  tipo: TipoTransacao
  valor: number
  categoriaId: string
  data: string
  descricao?: string
  repetirMensalmente: boolean
  observacao?: string
  tipoRecebimento?: TipoRecebimento
  ate?: string
  vigencias?: VigenciaConta[]
  categoriaNome?: string

  status?: StatusReceita | StatusDespesa
  tipoCadastro?: TipoCadastro
  dataPagamento?: string
  formaPagamento?: FormaPagamento
}

export type NovaTransacao = Omit<Transacao, "id" | "idBanco">

// Dados que a pessoa pode alterar numa conta
export type EdicaoConta = {
  nome: string
  valor: number
  dia?: number
  data?: string
  observacao?: string
  tipoRecebimento?: TipoRecebimento
}

// Pagamento/recebimento confirmado
export type NovaBaixa = {
  transacaoId: string
  competencia: string
  dataRealizada: string
  valorRealizado: number
}

// Resultado de um depósito ou retirada numa meta
export type ResultadoMovimento =
  | 'ok'
  | 'concluida'
  | 'saldoInsuficiente'
  | 'naoEncontrada'

type FinanceiroContextValue = FinanceiroState & {
  setRendaFixa: (valor?: number) => void
  setRendaVariavel: (valor?: number) => void
  setSalario: (valor?: number) => void
  setDespesas: (valor?: number) => void
  setEconomiaFutura: (valor?: number) => void
  setTempoEconomia: (valor?: number) => void

  metas: Meta[]
  carregarMetas: () => Promise<void>
  criarMeta: (dados: NovaMeta) => Promise<Meta>
  movimentarMeta: (
    id: string,
    tipo: 'deposito' | 'retirada',
    valor: number,
  ) => Promise<ResultadoMovimento>
  cancelarMeta: (id: string) => Promise<void>
  reabrirMeta: (id: string) => Promise<void>
  editarMeta: (
    id: string,
    dados: { nome: string; tipo: Meta['tipo']; valorTotal: number },
  ) => Promise<'ok' | 'concluida'>
  excluirMeta: (id: string) => Promise<void>

  transacoes: Transacao[]
  carregarTransacoes: () => Promise<void>
  adicionarTransacao: (dados: NovaTransacao) => Promise<Transacao>

  baixas: Baixa[]
  registrarBaixa: (dados: NovaBaixa) => Promise<void>
  editarTransacao: (
    id: string,
    dados: EdicaoConta,
    competencia: string,
  ) => Promise<void>
  excluirTransacao: (id: string, competencia: string) => Promise<void>

  notificacoesLidas: string[]
  marcarNotificacoesLidas: (ids: string[]) => void
}

const FinanceiroContext =
  createContext<FinanceiroContextValue | undefined>(undefined)

function rotaAvulsa(transacao: Transacao) {
  return `/${transacao.tipo === 'entrada' ? 'receitas' : 'despesas'}/${transacao.idBanco}`
}

function rotaRecorrente(transacao: Transacao, competencia: string) {
  return `/contas-recorrentes/${transacao.tipo === 'entrada' ? 'receita' : 'despesa'}/${transacao.idBanco}/${competencia}`
}

function dataBackendParaTela(data?: string | null) {
  if (!data) {
    return undefined
  }

  const somenteData = data.slice(0, 10)
  const [ano, mes, dia] = somenteData.split("-")

  return `${dia}/${mes}/${ano}`
}

function dataTelaParaBackend(data?: string) {
  if (!data) {
    return undefined
  }

  const [dia, mes, ano] = data.split("/")

  return `${ano}-${mes}-${dia}`
}

type CompetenciaApi = {
  id: number
  competencia: string
  nome: string | null
  dia: number | null
  valorPrevisto: number | string | null
  observacao: string | null
  tipoRecebimento: TipoRecebimento | null
  alteradaEm: string | null
  dataRealizada: string | null
  valorRealizado: number | string | null
  valorPrevistoBaixa: number | string | null
  registradaEm: string | null
}

function interpretarVigencias(competencias: CompetenciaApi[] = []): VigenciaConta[] {
  return competencias.flatMap((item) => {
    if (!item.alteradaEm || item.nome === null || item.dia === null || item.valorPrevisto === null) return []
    return [{
      desde: item.competencia,
      alteradaEm: item.alteradaEm,
      dados: {
        nome: item.nome,
        dia: item.dia,
        valor: Number(item.valorPrevisto),
        observacao: item.observacao ?? undefined,
        tipoRecebimento: item.tipoRecebimento ?? undefined,
      },
    }]
  })
}

function interpretarBaixas(transacaoId: string, competencias: CompetenciaApi[] = []): Baixa[] {
  return competencias.flatMap((item) => {
    const dataRealizada = dataBackendParaTela(item.dataRealizada)
    if (!item.registradaEm || !dataRealizada || item.valorPrevistoBaixa === null || item.valorRealizado === null) return []
    return [{
      id: String(item.id),
      transacaoId,
      competencia: item.competencia,
      dataRealizada,
      valorPrevisto: Number(item.valorPrevistoBaixa),
      valorRealizado: Number(item.valorRealizado),
      registradaEm: item.registradaEm,
    }]
  })
}

function mesAtualBackend() {
  const hoje = new Date()
  const ano = hoje.getFullYear()

  const mes = String(
    hoje.getMonth() + 1,
  ).padStart(2, "0")

  return `${ano}-${mes}`
}

function converterMetaApi(meta: MetaApi): Meta {
  const dataFinal =
    meta.Mdata_conclusao ??
    meta.Mdata_cancelamento ??
    undefined

  return {
    id: String(meta.id_Meta),

    nome: meta.Mnome,

    tipo:
      meta.Mtipo === "MENSAL"
        ? "mes"
        : "longoPrazo",

    status:
      meta.Mstatus === "CONCLUIDA"
        ? "concluida"
        : meta.Mstatus === "CANCELADA"
          ? "cancelada"
          : "andamento",

    valorAtual: Number(meta.Mvalor_atual),

    valorTotal: Number(meta.Mvalor_objetivo),

    configurada: meta.Mconfigurada,

    dataLimite: dataBackendParaTela(meta.Mprazo),

    dataFinal: dataFinal
      ? dataFinal.slice(0, 10)
      : undefined,

    categoriaId: "outros",

    movimentacoes: (
      meta.MovimentacaoMeta ?? []
    ).map((movimentacao) => {
      const instante = new Date(movimentacao.data)

      return {
        id: String(movimentacao.id_Movimentacao),

        tipo:
          movimentacao.tipo === "APORTE"
            ? "deposito"
            : "retirada",

        valor: Number(movimentacao.valor),

        data: movimentacao.data.slice(0, 10),

        horario: instante.toLocaleTimeString(
          "pt-BR",
          {
            hour: "2-digit",
            minute: "2-digit",
          },
        ),
      }
    }),
  }
}

const CATEGORIAS_PADRAO: Record<string, number> = {
  // Receitas
  salario: 19,
  "renda extra": 20,
  rendimentos: 21,
  presente: 22,
  reembolso: 23,
  outros_receita: 24,
  vendas: 25,
  "aluguel recebido": 26,
  restituição: 27,
  bonus: 28,

  // Despesas
  academia: 14,
  alimentacao: 4,
  contas: 7,
  educacao: 11,
  lazer: 6,
  manutencao: 17,
  mercado: 10,
  moradia: 12,
  outros_despesa: 9,
  pets: 15,
  presentes: 18,
  saude: 8,
  transporte: 5,
  vestuario: 13,
  viagem: 16,
};


export function FinanceiroProvider({
  children,
}: {
  children: ReactNode
}) {
  // Usuário autenticado
  const { user } = useAuth()
  const usuarioAtual = useRef(user?.id)
  usuarioAtual.current = user?.id
  const revisaoTransacoes = useRef(0)

  // Dados financeiros
  const [rendaFixa, setRendaFixa] = useState<number | undefined>()
  const [rendaVariavel, setRendaVariavel] = useState<number | undefined>()
  const [salario, setSalario] = useState<number | undefined>()
  const [despesas, setDespesas] = useState<number | undefined>()
  const [economiaFutura, setEconomiaFutura] = useState<number | undefined>()
  const [tempoEconomia, setTempoEconomia] = useState<number | undefined>()

  // Metas
  const [metas, setMetas] = useState<Meta[]>([])

  // Transações
  const [transacoes, setTransacoes] = useState<Transacao[]>([])

  // Pagamentos e notificações
  const [baixas, setBaixas] = useState<Baixa[]>([])
  const [notificacoesLidas, setNotificacoesLidas] = useState<string[]>([])

  // Recupera receitas e despesas salvas no banco
  const carregarTransacoes = useCallback(async (): Promise<void> => {
    const solicitante = usuarioAtual.current;
    const revisao = ++revisaoTransacoes.current;
    if (!solicitante) return;
    const [resReceitas, resDespesas] = await Promise.all([
      api.get("/receitas"),
      api.get("/despesas"),
    ]);

    const extrairLista = (resposta: any, chave: string) => {
      const dados = resposta?.data;

      if (Array.isArray(dados)) {
        return dados;
      }

      if (Array.isArray(dados?.[chave])) {
        return dados[chave];
      }

      if (Array.isArray(dados?.dados)) {
        return dados.dados;
      }

      return [];
    };

    const receitas = extrairLista(resReceitas, "receitas");
    const despesasCarregadas = extrairLista(resDespesas, "despesas");

    const receitasFormatadas: Transacao[] = receitas.map(
      (receita: any) => ({
        id: `entrada-${receita.id_Receita ?? receita.id}`,
        idBanco: Number(receita.id_Receita ?? receita.id),
        tipo: "entrada",
        valor: Number(receita.valor),
        categoriaId: receita.id_CategoriaPersonalizada
          ? `personalizada-${receita.id_CategoriaPersonalizada}`
          : idDaCategoriaNaTela("RECEITA", receita.Categoria?.nome),
        categoriaNome: receita.CategoriaPersonalizada?.nome ?? receita.Categoria?.nome,
        data: dataBackendParaTela(
          receita.data_recebimento ?? receita.dataRecebimento,
        ) ?? "",
        descricao: receita.descricao,
        repetirMensalmente: receita.frequencia === "MENSAL",
        observacao: receita.observacao ?? undefined,
        tipoRecebimento: receita.tipo_recebimento ?? undefined,
        ate: receita.competencia_fim ?? undefined,
        vigencias: interpretarVigencias(receita.competencias),
        status: receita.status,
        tipoCadastro: receita.tipo,
      }),
    );

    const despesasFormatadas: Transacao[] = despesasCarregadas.map(
      (despesa: any) => ({
        id: `gasto-${despesa.id_Despesa ?? despesa.id}`,
        idBanco: Number(despesa.id_Despesa ?? despesa.id),
        tipo: "gasto",
        valor: Number(despesa.valor),
        categoriaId: despesa.id_CategoriaPersonalizada
          ? `personalizada-${despesa.id_CategoriaPersonalizada}`
          : idDaCategoriaNaTela("DESPESA", despesa.Categoria?.nome),
        categoriaNome: despesa.CategoriaPersonalizada?.nome ?? despesa.Categoria?.nome,
        data: dataBackendParaTela(
          despesa.data_vencimento ?? despesa.dataVencimento,
        ) ?? "",
        descricao: despesa.descricao,
        repetirMensalmente: despesa.frequencia === "MENSAL",
        observacao: despesa.observacao ?? undefined,
        ate: despesa.competencia_fim ?? undefined,
        vigencias: interpretarVigencias(despesa.competencias),
        status: despesa.status,
        tipoCadastro: despesa.tipo,
        dataPagamento: dataBackendParaTela(
          despesa.data_pagamento ?? despesa.dataPagamento,
        ),
        formaPagamento: despesa.forma_pagamento ?? despesa.formaPagamento,
      }),
    );

    if (solicitante !== usuarioAtual.current || revisao !== revisaoTransacoes.current) return;
    setTransacoes([
      ...receitasFormatadas,
      ...despesasFormatadas,
    ]);
    setBaixas([
      ...receitas.flatMap((receita: any) => interpretarBaixas(`entrada-${receita.id_Receita ?? receita.id}`, receita.competencias)),
      ...despesasCarregadas.flatMap((despesa: any) => interpretarBaixas(`gasto-${despesa.id_Despesa ?? despesa.id}`, despesa.competencias)),
    ]);
  }, []);

  // Recupera os dados financeiros salvos no banco
  const carregarPerfilFinanceiro = useCallback(async (): Promise<void> => {
    try {
      console.log("Buscando dados financeiros...")

      const perfil = await perfilFinanceiroService.buscar()

      console.log("Dados financeiros recebidos da API:", perfil)

      if (!perfil) {
        setRendaFixa(undefined)
        setRendaVariavel(undefined)
        setSalario(undefined)
        setDespesas(undefined)
        setEconomiaFutura(undefined)
        setTempoEconomia(undefined)
        return
      }

      const fixa =
        perfil.renda_fixa == null
          ? undefined
          : Number(perfil.renda_fixa)

      const variavel =
        perfil.renda_variavel == null
          ? undefined
          : Number(perfil.renda_variavel)

      const total = (fixa ?? 0) + (variavel ?? 0)

      setRendaFixa(fixa)
      setRendaVariavel(variavel)
      setSalario(total > 0 ? total : undefined)

      setDespesas(
        perfil.despesas_mensais == null
          ? undefined
          : Number(perfil.despesas_mensais)
      )

      setEconomiaFutura(
        perfil.economia_futura == null
          ? undefined
          : Number(perfil.economia_futura)
      )

      setTempoEconomia(
        perfil.tempo_economia == null
          ? undefined
          : Number(perfil.tempo_economia)
      )

      console.log("Dados financeiros atualizados:", {
        rendaFixa: fixa,
        rendaVariavel: variavel,
        salario: total,
        despesas: perfil.despesas_mensais,
        economiaFutura: perfil.economia_futura,
        tempoEconomia: perfil.tempo_economia,
      })
    } catch (error) {
      console.error("Erro ao buscar dados financeiros:", error)
      throw error
    }
  }, [])

  // Guarda a transação do Novo gasto
  const adicionarTransacao = useCallback(
    async (dados: NovaTransacao): Promise<Transacao> => {
      const solicitante = usuarioAtual.current;
      const ehReceita = dados.tipo === "entrada";

      const categoria = await resolverCategoriaLancamento(
        ehReceita ? "RECEITA" : "DESPESA",
        dados.categoriaId,
        dados.categoriaNome,
      );

      const frequencia = dados.repetirMensalmente
        ? "MENSAL"
        : "UNICA";

      const descricao =
        dados.descricao?.trim() || dados.categoriaId;

      let resposta: any;

      if (ehReceita) {
        resposta = await api.post("/receitas", {
          ...categoria,
          descricao,
          valor: dados.valor,
          data_recebimento: dataTelaParaBackend(dados.data),
          tipo: dados.tipoCadastro,
          status: dados.status,
          frequencia,
          observacao: dados.observacao,
        });
      } else {
        if (!dados.formaPagamento) {
          throw new Error("Informe a forma de pagamento.");
        }

        if (dados.status === "PAGA" && !dados.dataPagamento) {
          throw new Error("Informe a data do pagamento.");
        }

        resposta = await api.post("/despesas", {
          ...categoria,
          descricao,
          valor: dados.valor,
          data_vencimento: dataTelaParaBackend(dados.data),
          data_pagamento:
            dados.status === "PAGA"
              ? dataTelaParaBackend(dados.dataPagamento)
              : null,
          tipo: dados.tipoCadastro,
          frequencia,
          forma_pagamento: dados.formaPagamento,
          status: dados.status,
          observacao: dados.observacao,
        });
      }

      const registro = resposta.data.receita ??
        resposta.data.despesa ??
        resposta.data;

      const idBanco = Number(ehReceita ? registro.id_Receita : registro.id_Despesa);
      const transacao: Transacao = {
        ...dados,
        id: `${dados.tipo}-${idBanco}`,
        idBanco,
        valor: Number(registro.valor),
      };

      if (solicitante === usuarioAtual.current) {
        ++revisaoTransacoes.current;
        setTransacoes((atual) => [transacao, ...atual]);
      }

      return transacao;
    },
    []
  );

  const registrarBaixa = useCallback(async (dados: NovaBaixa) => {
    const solicitante = usuarioAtual.current
    const transacao = transacoes.find((item) => item.id === dados.transacaoId)
    if (!transacao || !transacao.repetirMensalmente) {
      throw new Error('Conta recorrente não encontrada.')
    }

    const { data } = await api.post<CompetenciaApi>(
      `${rotaRecorrente(transacao, dados.competencia)}/baixa`,
      {
        dataRealizada: dataTelaParaBackend(dados.dataRealizada),
        valorRealizado: dados.valorRealizado,
      },
    )

    if (solicitante !== usuarioAtual.current) return
    ++revisaoTransacoes.current
    const [baixa] = interpretarBaixas(transacao.id, [data])
    if (baixa) setBaixas((lista) => [
      baixa,
      ...lista.filter((item) => item.id !== baixa.id),
    ])
  }, [transacoes])

  const editarTransacao = useCallback(async (
    id: string,
    dados: EdicaoConta,
    competencia: string,
  ) => {
    const solicitante = usuarioAtual.current
    const transacao = transacoes.find((item) => item.id === id)
    if (!transacao) throw new Error('Conta não encontrada.')
    const observacao = dados.observacao?.trim() || null

    if (transacao.repetirMensalmente) {
      const { data } = await api.put<{ vigencia: CompetenciaApi }>(
        rotaRecorrente(transacao, competencia),
        { ...dados, observacao },
      )
      if (solicitante !== usuarioAtual.current) return
      ++revisaoTransacoes.current
      const [vigencia] = interpretarVigencias([data.vigencia])
      if (vigencia) setTransacoes((lista) => lista.map((item) => item.id !== id ? item : {
        ...item,
        vigencias: [
          ...(item.vigencias ?? []).filter((atual) => atual.desde !== vigencia.desde),
          vigencia,
        ].sort((a, b) => a.desde.localeCompare(b.desde)),
      }))
      return
    }

    const entrada = transacao.tipo === 'entrada'
    await api.put(rotaAvulsa(transacao), {
      descricao: dados.nome.trim(),
      valor: dados.valor,
      observacao,
      ...(entrada ? {
        data_recebimento: dataTelaParaBackend(dados.data),
        tipo_recebimento: dados.tipoRecebimento,
      } : {
        data_vencimento: dataTelaParaBackend(dados.data),
      }),
    })

    if (solicitante !== usuarioAtual.current) return
    ++revisaoTransacoes.current
    setTransacoes((lista) => lista.map((item) => item.id !== id ? item : {
      ...item,
      descricao: dados.nome.trim(),
      valor: dados.valor,
      data: dados.data ?? item.data,
      observacao: observacao ?? undefined,
      tipoRecebimento: dados.tipoRecebimento ?? item.tipoRecebimento,
    }))
  }, [transacoes])

  const excluirTransacao = useCallback(async (id: string, competencia: string) => {
    const solicitante = usuarioAtual.current
    const transacao = transacoes.find((item) => item.id === id)
    if (!transacao) throw new Error('Conta não encontrada.')

    if (transacao.repetirMensalmente) {
      const { data } = await api.delete<{ removida?: boolean; competenciaFim?: string }>(
        rotaRecorrente(transacao, competencia),
      )
      if (solicitante !== usuarioAtual.current) return
      if (!data.removida) {
        ++revisaoTransacoes.current
        setTransacoes((lista) => lista.map((item) =>
          item.id !== id ? item : { ...item, ate: data.competenciaFim },
        ))
        return
      }
    } else {
      await api.delete(rotaAvulsa(transacao))
      if (solicitante !== usuarioAtual.current) return
    }

    ++revisaoTransacoes.current
    setTransacoes((lista) => lista.filter((item) => item.id !== id))
    setBaixas((lista) => lista.filter((item) => item.transacaoId !== id))
  }, [transacoes])

  // Marca notificações como lidas
  const marcarNotificacoesLidas = useCallback(
    (ids: string[]) => {
      setNotificacoesLidas((atual) =>
        Array.from(new Set([...atual, ...ids])),
      )
    },
    [],
  )

  // Carrega metas do banco
  const carregarMetas = useCallback(
    async (): Promise<void> => {
      const mes = mesAtualBackend()

      const [ativas, historico] = await Promise.all([
        listarMetasApi(mes),
        listarHistoricoApi(),
      ])

      const todas = [
        ...ativas.mensais,
        ...ativas.longoPrazo,
        ...historico,
      ].map(converterMetaApi)

      setMetas(todas)
    },
    [],
  )

  // Carrega receitas e despesas quando o usuário estiver autenticado
  useEffect(() => {
    setTransacoes([])
    setBaixas([])
    if (!user?.id) {
      return
    }

    void carregarTransacoes().catch((error) => {
      console.error(
        "Erro ao recuperar receitas e despesas:",
        error,
      )
    })
  }, [user?.id, carregarTransacoes])

  // Carrega as informações quando o usuário estiver autenticado
  useEffect(() => {
    if (!user?.id) {
      setMetas([])
      return
    }

    void carregarMetas().catch((error) => {
      console.error(
        "Erro ao recuperar metas do Neon:",
        error,
      )
    })
  }, [user?.id, carregarMetas])

  // Recupera os dados financeiros do usuário autenticado
  useEffect(() => {
    if (!user?.id) {
      setRendaFixa(undefined)
      setRendaVariavel(undefined)
      setSalario(undefined)
      setDespesas(undefined)
      setEconomiaFutura(undefined)
      setTempoEconomia(undefined)
      return
    }

    void carregarPerfilFinanceiro().catch((error) => {
      console.error(
        "Erro ao recuperar dados financeiros:",
        error
      )
    })
  }, [user?.id, carregarPerfilFinanceiro])

  // Cria uma meta no backend
  const criarMeta = useCallback(
    async (dados: NovaMeta): Promise<Meta> => {
      const resposta = await criarMetaApi({
        nome: dados.nome.trim(),
        tipo:
          dados.tipo === 'mes'
            ? 'MENSAL'
            : 'LONGO_PRAZO',
        valorObjetivo: dados.valorTotal,
        valorInicial: dados.valorInicial,
        dataLimite: dataTelaParaBackend(
          dados.dataLimite,
        ),
        mesReferencia:
          dados.tipo === 'mes'
            ? mesAtualBackend()
            : undefined,
      })

      const meta = converterMetaApi(resposta)

      setMetas((atual) => [
        ...atual.filter((item) => item.id !== meta.id),
        meta,
      ])

      return meta
    },
    [],
  )

  // Deposita ou retira de uma meta
  const movimentarMeta = useCallback(
    async (
      id: string,
      tipo: 'deposito' | 'retirada',
      valor: number,
    ): Promise<ResultadoMovimento> => {
      const meta = metas.find(
        (item) => item.id === id,
      )

      if (!meta || meta.status !== 'andamento') {
        return 'naoEncontrada'
      }

      if (
        tipo === 'retirada' &&
        valor > meta.valorAtual
      ) {
        return 'saldoInsuficiente'
      }

      const idNumero = Number(id)

      if (
        !Number.isInteger(idNumero) ||
        idNumero <= 0
      ) {
        return 'naoEncontrada'
      }

      const resposta =
        tipo === 'deposito'
          ? await adicionarAporteApi(idNumero, valor)
          : await retirarMetaApi(idNumero, valor)

      await carregarMetas()

      return resposta?.meta?.Mstatus === 'CONCLUIDA'
        ? 'concluida'
        : 'ok'
    },
    [metas, carregarMetas],
  )

  // Cancela uma meta
  const cancelarMeta = useCallback(
    async (id: string): Promise<void> => {
      const idNumero = Number(id)

      if (
        !Number.isInteger(idNumero) ||
        idNumero <= 0
      ) {
        return
      }

      await cancelarMetaApi(idNumero)
      await carregarMetas()
    },
    [carregarMetas],
  )

  // Edita uma meta
  const editarMeta = useCallback(
    async (
      id: string,
      dados: {
        nome: string
        tipo: Meta['tipo']
        valorTotal: number
      },
    ): Promise<'ok' | 'concluida'> => {
      const idNumero = Number(id)

      if (
        !Number.isInteger(idNumero) ||
        idNumero <= 0
      ) {
        return 'ok'
      }

      const atual = metas.find(
        (item) => item.id === id,
      )

      const resposta = await atualizarMetaApi(
        idNumero,
        {
          nome: dados.nome.trim(),
          tipo:
            dados.tipo === 'mes'
              ? 'MENSAL'
              : 'LONGO_PRAZO',
          valorObjetivo: dados.valorTotal,
          mesReferencia:
            dados.tipo === 'mes' &&
            atual?.tipo !== 'mes'
              ? mesAtualBackend()
              : undefined,
        },
      )

      await carregarMetas()

      return resposta?.Mstatus === 'CONCLUIDA'
        ? 'concluida'
        : 'ok'
    },
    [metas, carregarMetas],
  )

  // Reabre uma meta
  const reabrirMeta = useCallback(
    async (id: string): Promise<void> => {
      const idNumero = Number(id)

      if (
        !Number.isInteger(idNumero) ||
        idNumero <= 0
      ) {
        return
      }

      await reabrirMetaApi(idNumero)
      await carregarMetas()
    },
    [carregarMetas],
  )

  // Mantido por compatibilidade com a tela atual
  const excluirMeta = cancelarMeta

  // Valores disponibilizados pelo contexto
  const value = useMemo(
    () => ({
      rendaFixa,
      rendaVariavel,
      salario,
      despesas,
      economiaFutura,
      tempoEconomia,

      setRendaFixa,
      setRendaVariavel,
      setSalario,
      setDespesas,
      setEconomiaFutura,
      setTempoEconomia,

      metas,
      carregarMetas,
      criarMeta,
      movimentarMeta,
      cancelarMeta,
      reabrirMeta,
      editarMeta,
      excluirMeta,

      transacoes,
      carregarTransacoes,
      adicionarTransacao,

      baixas,
      registrarBaixa,
      editarTransacao,
      excluirTransacao,

      notificacoesLidas,
      marcarNotificacoesLidas,
    }),
    [
      rendaFixa,
      rendaVariavel,
      salario,
      despesas,
      economiaFutura,
      tempoEconomia,
      metas,
      carregarMetas,
      criarMeta,
      movimentarMeta,
      cancelarMeta,
      reabrirMeta,
      editarMeta,
      excluirMeta,
      transacoes,
      carregarTransacoes,
      adicionarTransacao,
      baixas,
      registrarBaixa,
      editarTransacao,
      excluirTransacao,
      notificacoesLidas,
      marcarNotificacoesLidas,
    ],
  )

  return (
    <FinanceiroContext.Provider value={value}>
      {children}
    </FinanceiroContext.Provider>
  )
}

export function useFinanceiro() {
  const context = useContext(FinanceiroContext)

  if (!context) {
    throw new Error(
      'useFinanceiro deve ser usado dentro de FinanceiroProvider',
    )
  }

  return context
}
