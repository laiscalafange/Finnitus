import { useEffect, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { Car, CreditCard, Home, Plane, Plus, Target, Wrench } from "lucide-react-native";
import { useRouter } from "expo-router";
import { BackgroundGradient } from "../../shared/components/backgroundGradient";
import { Button } from "../../shared/components/Button";
import { Input } from "../../shared/components/Input";
import { SelectCard } from "../../shared/components/SelectCard";
import { ProgressDots } from "../../shared/components/ProgressDots/ProgressDots";
import { Cores } from "@/shared/constants/Cores";
import { styles } from "../../styles/FutureGoalsStyles";
import { useAuth } from "../../features/authContext";
import { useFinanceiro } from "../../features/financeiroContext";
import { api, errorMessage } from "@/services/api";

const OPTIONS = [
  { label: "Viagem", icon: Plane },
  { label: "Carro novo", icon: Car },
  { label: "Casa nova", icon: Home },
  { label: "Pagar dívida", icon: CreditCard },
  { label: "Reforma", icon: Wrench },
];
const LIMITE_OBJETIVOS = 10;
const MENSAGEM_LIMITE = "Selecione no máximo 10 objetivos.";

const chaveNome = (nome: string) => nome.trim().toLowerCase();
const nomesProntos = new Set(OPTIONS.map(({ label }) => chaveNome(label)));
type ObjetivoInicial = { id_Meta: number; Mnome: string };

export default function MetasFuturas() {
  const roteador = useRouter();
  const { carregarMetas } = useFinanceiro();
  const { avancarConfiguracaoInicial } = useAuth();
  const [originais, setOriginais] = useState<ObjetivoInicial[]>([]);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [personalizados, setPersonalizados] = useState<string[]>([]);
  const [mostrarCampo, setMostrarCampo] = useState(false);
  const [nome, setNome] = useState("");
  const [erroNome, setErroNome] = useState("");
  const [status, setStatus] = useState<"carregando" | "pronto" | "erro">("carregando");
  const [tentativa, setTentativa] = useState(0);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const pedido = new AbortController();
    api.get<{ metas: ObjetivoInicial[] }>("/metas/iniciais", { signal: pedido.signal })
      .then(({ data }) => {
        if (pedido.signal.aborted) return;
        setOriginais(data.metas);
        const nomes = new Map(data.metas.map(({ Mnome }) => [chaveNome(Mnome), Mnome]));
        setSelecionados([...nomes.values()]);
        setPersonalizados([...nomes].filter(([chave]) => !nomesProntos.has(chave)).map(([, valor]) => valor));
        setStatus("pronto");
      })
      .catch(() => {
        if (!pedido.signal.aborted) setStatus("erro");
      });
    return () => pedido.abort();
  }, [tentativa]);

  const chavesSelecionadas = new Set(selecionados.map(chaveNome));
  const bloqueado = salvando || status !== "pronto";

  function alternar(objetivo: string) {
    if (bloqueado) return;
    const chave = chaveNome(objetivo);
    if (chavesSelecionadas.has(chave)) {
      setSelecionados(selecionados.filter((item) => chaveNome(item) !== chave));
    } else if (selecionados.length < LIMITE_OBJETIVOS) {
      setSelecionados([...selecionados, objetivo]);
    } else {
      Alert.alert("Limite de objetivos", MENSAGEM_LIMITE);
    }
  }

  function incluirPersonalizado() {
    const objetivo = nome.trim();
    const chave = chaveNome(objetivo);
    if (!objetivo) {
      setErroNome("Digite o nome do objetivo.");
      return null;
    }
    if (chavesSelecionadas.has(chave)) {
      setErroNome("Esse objetivo já está selecionado.");
      return null;
    }
    if (selecionados.length >= LIMITE_OBJETIVOS) {
      setErroNome(MENSAGEM_LIMITE);
      return null;
    }

    const nomes = [...selecionados, objetivo];
    setSelecionados(nomes);
    if (!nomesProntos.has(chave) && !personalizados.some((item) => chaveNome(item) === chave)) {
      setPersonalizados([...personalizados, objetivo]);
    }
    fecharCampo();
    return nomes;
  }

  function fecharCampo() {
    setMostrarCampo(false);
    setNome("");
    setErroNome("");
  }

  async function confirmar() {
    if (bloqueado) return;
    const nomes = nome.trim() ? incluirPersonalizado() : selecionados;
    if (!nomes) return;

    const escolhidos = new Set(nomes.map(chaveNome));
    const removerIds = originais
      .filter(({ Mnome }) => !escolhidos.has(chaveNome(Mnome)))
      .map(({ id_Meta }) => id_Meta);

    try {
      setSalvando(true);
      const { data } = await api.post<{ metas: ObjetivoInicial[] }>("/metas/iniciais", { nomes, removerIds });
      // Guarda a seleção gravada para uma eventual nova tentativa de avançar.
      setOriginais(data.metas);
      await carregarMetas();
      await avancarConfiguracaoInicial("METAS");
      roteador.push("/configuracaoInicial/FutureVision");
    } catch (erro) {
      Alert.alert("Não foi possível continuar", errorMessage(erro));
    } finally {
      setSalvando(false);
    }
  }

  const opcoes = [...OPTIONS, ...personalizados.map((label) => ({ label, icon: Target }))];

  return (
    <View style={{ flex: 1 }}>
      <BackgroundGradient />
      <View style={styles.container}>
        <View style={styles.header}>
          <ProgressDots total={4} atual={3} />
          <Text style={styles.titulo} maxFontSizeMultiplier={1.1}>
            <Text style={styles.tituloDestaque}>Metas</Text> futuras
          </Text>
          <Text style={styles.subtitulo} maxFontSizeMultiplier={1.1}>
            O que você deseja conquistar nos próximos anos?
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Sonhos futuros</Text>

        <ScrollView
          style={styles.lista}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {status === "carregando" ? (
            <Text style={styles.subtitulo}>Carregando objetivos…</Text>
          ) : null}
          {status === "erro" ? (
            <Button
              titulo="Tentar carregar de novo"
              variante="outline"
              onPress={() => {
                setStatus("carregando");
                setTentativa((atual) => atual + 1);
              }}
            />
          ) : null}
          {status === "pronto" ? (
            <>
              {opcoes.map(({ label, icon: Icon }) => {
                const chave = chaveNome(label);
                const selecionado = chavesSelecionadas.has(chave);
                return (
                  <SelectCard
                    key={chave}
                    label={label}
                    icon={<Icon size={22} color={selecionado ? Cores.destaque.limao : Cores.roxo.claro} />}
                    selected={selecionado}
                    onPress={() => alternar(label)}
                  />
                );
              })}
              {mostrarCampo ? (
                <View style={styles.campoPersonalizado}>
                  <Input
                    label="Nome do objetivo"
                    placeholder="Ex. Fazer um intercâmbio"
                    maxLength={100}
                    autoCapitalize="sentences"
                    editable={!bloqueado}
                    value={nome}
                    onChangeText={(valor) => {
                      setNome(valor);
                      setErroNome("");
                    }}
                    erro={erroNome}
                  />
                  <Button
                    titulo="Adicionar objetivo"
                    tamanho="compacto"
                    disabled={bloqueado}
                    onPress={incluirPersonalizado}
                  />
                  <Button
                    titulo="Cancelar objetivo personalizado"
                    variante="botaotexto"
                    disabled={bloqueado}
                    onPress={fecharCampo}
                  />
                </View>
              ) : (
                <SelectCard
                  label="Objetivo personalizado"
                  icon={<Plus size={22} color={Cores.roxo.claro} />}
                  showCheckbox={false}
                  onPress={() => {
                    if (!bloqueado) setMostrarCampo(true);
                  }}
                />
              )}
            </>
          ) : null}
        </ScrollView>

        <View style={styles.botao}>
          <Button
            titulo={salvando ? "Salvando..." : "Confirmar"}
            disabled={bloqueado}
            onPress={confirmar}
          />
        </View>
      </View>
    </View>
  );
}
