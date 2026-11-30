
import { useState } from "react";
import { ScrollView, View, TouchableOpacity } from "react-native";
import { Text } from "@/shared/components/Texto";
import { useLocalSearchParams, useRouter } from "expo-router";

import { HeaderInterno } from "../../shared/components/Header";
import { BackgroundGradient } from "@/shared/components/backgroundGradient";
import { Button } from "../../shared/components/Button";
import { Cores } from "../../shared/constants/Cores";
import { Rotas } from "../../shared/constants/Rotas";

import { AlternadorTipo } from "@/features/menuMais/components/AlternadorTipo";
import { styles as form } from "@/features/menuMais/styles/formulario";
import { useVoltar } from "@/features/menuMais/useVoltar";
import { useMoedaVisivel } from "@/features/configuracoesContext";
import { useFinanceiro } from "@/features/financeiroContext";
import { errorMessage } from "@/services/api";
import {
  competenciaAtual,
  competenciaAnterior,
  contaDoMes,
  type ContaDoMes,
  dataPorExtenso,
  diferencaDaConta,
  estaAberta,
  mesPorExtenso,
  primeiraCompetenciaEditavel,
  nomeCompetencia,
  rotuloData,
  versaoNoMes,
} from "@/features/contas/contasData";
import {
  BadgeStatus,
  LinhaInfo,
  ModalCartao,
  textoDiferenca,
} from "@/features/contas/components/ContaUI";
import { ModalConfirmarConta } from "@/features/contas/components/ConfirmarConta";
import { styles } from "@/features/contas/styles";
import { styles as modal } from "@/features/menuMais/components/ModalReserva/styles";
import { Trash2 } from "lucide-react-native";

type Aba = "info" | "historico";

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "info", rotulo: "Informações" },
  { id: "historico", rotulo: "Histórico" },
];

const TIPOS_RECEBIMENTO = {
  integral: "Integral",
  parcial: "Parcial",
  adiantamento: "Adiantamento",
} as const;

// Tela "Detalhes da despesa/receita fixa". Recebe ?id=...&competencia=AAAA-MM.
export default function DetalhesConta() {
  const moedaVisivel = useMoedaVisivel();
  const router = useRouter();
  const voltar = useVoltar();
  const { id, competencia: competenciaParam } = useLocalSearchParams<{
    id?: string;
    competencia?: string;
  }>();

  const { transacoes, baixas, excluirTransacao } = useFinanceiro();

  const [aba, setAba] = useState<Aba>("info");
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [salvandoExclusao, setSalvandoExclusao] = useState(false);
  const [erroExclusao, setErroExclusao] = useState("");
  const [confirmandoBaixa, setConfirmandoBaixa] = useState(false);

  const transacao = transacoes.find((item) => item.id === id);
  const competencia = competenciaParam ?? competenciaAtual();
  const conta = transacao ? contaDoMes(transacao, baixas, competencia) : undefined;

  const tituloHeader = conta?.tipo === "entrada" ? "Detalhes da receita" : "Detalhes da despesa";

  if (!transacao || !conta) {
    return (
      <View style={form.container}>
        <BackgroundGradient variante="funcional" />
        <HeaderInterno titulo="Detalhes da conta" />
        <View style={form.formulario}>
          <Text style={styles.vazio}>Não encontramos essa conta neste mês. Ela pode ter sido excluída.</Text>
          <Button titulo="Voltar" variante="outline" onPress={voltar} />
        </View>
      </View>
    );
  }

  const Icone = conta.icone;
  const entrada = conta.tipo === "entrada";
  const aberta = estaAberta(conta);
  const diferenca = diferencaDaConta(conta);
  const resumoDiferenca = textoDiferenca(conta, moedaVisivel);

  const historicoBaixas = baixas
    .filter((baixa) => baixa.transacaoId === transacao.id)
    .sort((a, b) => b.registradaEm.localeCompare(a.registradaEm));

  const alteracoes = (transacao.vigencias ?? [])
    .map((vigencia) => ({
      vigencia,
      anterior: versaoNoMes(transacao, competenciaAnterior(vigencia.desde)).valor,
    }))
    .filter((item) => item.anterior !== item.vigencia.dados.valor)
    .sort((a, b) => b.vigencia.alteradaEm.localeCompare(a.vigencia.alteradaEm));

  function abrirConfirmar() {
    setConfirmandoBaixa(true);
  }

  function abrirEditar() {
    router.push({
      pathname: Rotas.editarConta,
      params: { id: transacao!.id, competencia },
    });
  }

  const inicioExclusao = conta.recorrente
    ? primeiraCompetenciaEditavel(transacao, baixas, competencia)
    : competencia;

  function fecharExclusao() {
    if (salvandoExclusao) return;
    setErroExclusao("");
    setConfirmandoExclusao(false);
  }

  async function excluir() {
    if (salvandoExclusao) return;
    setErroExclusao("");
    setSalvandoExclusao(true);
    try {
      await excluirTransacao(transacao!.id, competencia);
      setConfirmandoExclusao(false);
      voltar();
    } catch (falha) {
      setErroExclusao(errorMessage(falha));
    } finally {
      setSalvandoExclusao(false);
    }
  }

  return (
    <View style={form.container}>
      <BackgroundGradient variante="funcional" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={form.conteudo}>
        <HeaderInterno titulo={tituloHeader} />

        <View style={form.formulario}>
          {/* Resumo da conta */}
          <View style={styles.cartao}>
            <View style={styles.cartaoTopo}>
              <View style={styles.cartaoBolha}>
                <Icone size={28} color={Cores.texto.principal} />
              </View>

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.cartaoNome} numberOfLines={1}>{conta.nome}</Text>
                <Text style={styles.cartaoTipo}>
                  {entrada ? "Receita" : "Despesa"} {conta.recorrente ? "fixa · Mensal" : "avulsa"}
                </Text>
              </View>

              <BadgeStatus conta={conta} />
            </View>

            <Text style={styles.cartaoValor}>{moedaVisivel(conta.valorPrevisto)}</Text>
            <Text style={styles.cartaoValorLegenda}>
              Valor previsto · {nomeCompetencia(conta.competencia)}
            </Text>
          </View>

          <AlternadorTipo<Aba> valor={aba} aoMudar={setAba} opcoes={ABAS} />

          {aba === "info" ? (
            <View style={styles.cartao}>
              <LinhaInfo primeira rotulo="Valor previsto" valor={moedaVisivel(conta.valorPrevisto)} />
              <LinhaInfo
                rotulo={entrada ? "Data de recebimento" : "Data de vencimento"}
                valor={dataPorExtenso(conta.dataVencimento)}
              />
              <LinhaInfo rotulo="Frequência" valor={conta.recorrente ? "Mensal" : "Única"} />
              <LinhaInfo rotulo="Status" valor={rotuloStatusTexto(conta)} />

              {conta.valorRealizado !== undefined ? (
                <>
                  <LinhaInfo
                    rotulo={entrada ? "Data do recebimento" : "Data do pagamento"}
                    valor={conta.dataRealizada ? dataPorExtenso(conta.dataRealizada) : "-"}
                  />
                  <LinhaInfo
                    rotulo={entrada ? "Valor recebido" : "Valor pago"}
                    valor={moedaVisivel(conta.valorRealizado)}
                  />
                  {diferenca !== 0 ? (
                    <LinhaInfo
                      rotulo="Diferença em relação ao previsto"
                      valor={`${diferenca > 0 ? "+" : "-"}${moedaVisivel(Math.abs(diferenca))}`}
                    />
                  ) : null}
                </>
              ) : null}

              {entrada ? (
                <LinhaInfo
                  rotulo="Tipo de recebimento"
                  valor={TIPOS_RECEBIMENTO[conta.tipoRecebimento ?? "integral"]}
                />
              ) : null}

              <LinhaInfo rotulo="Observações" valor={conta.observacao || "-"} />
            </View>
          ) : (
            <View style={styles.cartao}>
              {historicoBaixas.length === 0 && alteracoes.length === 0 ? (
                <Text style={styles.historicoTexto}>
                  Nenhum {entrada ? "recebimento" : "pagamento"} registrado ainda. O histórico
                  aparece aqui quando você confirmar.
                </Text>
              ) : null}

              {historicoBaixas.map((baixa, indice) => (
                <View key={baixa.id} style={[styles.historicoItem, indice === 0 && styles.infoPrimeira]}>
                  <Text style={styles.historicoTitulo}>
                    {entrada ? "Recebimento confirmado" : "Pagamento confirmado"} ·{" "}
                    {nomeCompetencia(baixa.competencia)}
                  </Text>
                  <Text style={styles.historicoTexto}>
                    {entrada ? "Recebido" : "Pago"} em {baixa.dataRealizada}:{" "}
                    {moedaVisivel(baixa.valorRealizado)}
                    {"\n"}Previsto: {moedaVisivel(baixa.valorPrevisto)}
                    {baixa.valorRealizado !== baixa.valorPrevisto
                      ? ` · diferença de ${moedaVisivel(Math.abs(baixa.valorRealizado - baixa.valorPrevisto))} ${baixa.valorRealizado > baixa.valorPrevisto ? "a mais" : "a menos"}`
                      : ""}
                  </Text>
                </View>
              ))}

              {alteracoes.map(({ vigencia, anterior }) => (
                <View key={vigencia.desde + vigencia.alteradaEm} style={styles.historicoItem}>
                  <Text style={styles.historicoTitulo}>Valor previsto alterado</Text>
                  <Text style={styles.historicoTexto}>
                    De {moedaVisivel(anterior)} para {moedaVisivel(vigencia.dados.valor)} a partir de{" "}
                    {mesPorExtenso(vigencia.desde)}.
                  </Text>
                </View>
              ))}
            </View>
          )}

          {resumoDiferenca ? <Text style={styles.aviso}>{resumoDiferenca}</Text> : null}

          {/* Ações abaixo de Informações / Histórico */}
          <View style={styles.acoesContainer}>
            <View style={styles.acoesLinha}>
              {conta.recorrente && aberta ? (
                <View style={styles.acaoColuna}>
                  <Button
                    titulo={entrada ? "Foi recebida" : "Foi paga"}
                    onPress={abrirConfirmar}
                  />
                </View>
              ) : null}

              <View style={styles.acaoColuna}>
                <Button titulo="Editar" variante="outline" onPress={abrirEditar} />
              </View>
            </View>

            <TouchableOpacity
              style={styles.botaoExcluir}
              activeOpacity={0.8}
              onPress={() => setConfirmandoExclusao(true)}
              accessibilityRole="button"
            >
              <Trash2 size={19} color="#FF6B6B" />
              <Text style={styles.botaoExcluirTexto}>
                {entrada ? "Excluir receita" : "Excluir despesa"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Confirmar pagamento / recebimento */}
      <ModalConfirmarConta
        visible={confirmandoBaixa}
        conta={conta}
        aoFechar={() => setConfirmandoBaixa(false)}
      />

      {/* Confirmação de exclusão */}
      <ModalCartao visible={confirmandoExclusao} aoFechar={fecharExclusao}>
        <View style={modal.centralizado}>
          <View style={modal.iconeTopo}>
            <Trash2 size={44} color={Cores.roxo.claro} />
          </View>
          <Text style={[modal.titulo, modal.tituloCentro]}>
            Excluir {entrada ? "receita" : "despesa"}?
          </Text>
          <Text style={modal.texto}>
            {conta.recorrente
              ? `A conta deixa de existir a partir de ${mesPorExtenso(inicioExclusao)}. Os meses e ${entrada ? "recebimentos" : "pagamentos"} anteriores continuam no histórico.`
              : "Esse registro será removido definitivamente."}
          </Text>
          {erroExclusao ? <Text style={form.erro} accessibilityRole="alert">{erroExclusao}</Text> : null}
          <View style={modal.botoes}>
            <Button titulo={salvandoExclusao ? "Excluindo…" : "Excluir"} disabled={salvandoExclusao} variante="perigo" onPress={excluir} />
            <Button titulo="Cancelar" disabled={salvandoExclusao} variante="botaotexto" onPress={fecharExclusao} />
          </View>
        </View>
      </ModalCartao>
    </View>
  );
}

function rotuloStatusTexto(conta: ContaDoMes): string {
  const nome = conta.tipo === "gasto" ? "vence" : "é prevista";

  switch (conta.status) {
    case "paga":
      return "Paga";
    case "recebida":
      return diferencaDaConta(conta) < 0 ? "Recebida (parcial)" : "Recebida";
    case "atrasada":
      return `Atrasada · ${rotuloData(conta).toLowerCase()} há ${Math.abs(conta.diasParaVencer)} dia(s)`;
    case "pendente":
      return conta.diasParaVencer === 0
        ? `Pendente · ${nome} hoje`
        : `Pendente · ${nome} em ${conta.diasParaVencer} dia(s)`;
    default:
      return `Em dia · ${nome} em ${conta.diasParaVencer} dias`;
  }
}
