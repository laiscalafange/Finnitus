import { useId, useMemo, useState, type ComponentType } from 'react'
import { Text, TouchableOpacity, View, Image, Modal, Platform, Pressable } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import MaskedView from '@react-native-masked-view/masked-view'
import Svg, { Defs, Mask, Rect, Circle } from 'react-native-svg'
import { ArrowDown, ArrowUp, User } from 'lucide-react-native'
import { useIdioma } from '@/features/idioma'

import { Cores } from '../../constants/Cores'
import { getStyles } from './FloatingButtonStyles'
import { FloatingButtonProps } from './FloatingButtonTypes'

// O TypeScript não reconhece o MaskedView como componente JSX com os tipos
// atuais do React. O cast só resolve o erro de tipo, sem mudar o comportamento.
const MaskedViewJsx = MaskedView as unknown as ComponentType<any>

const NOTCH_R = 42
const FAB_R = 26
const BAR_H = 80

const ABAS = [
  {
    chave: 'home',
    rotulo: 'Início',
    icone: require("../../../../assets/icones/casa.png"),
  },
  {
    chave: 'dashboard',
    rotulo: 'Visão geral',
    icone: require("../../../../assets/icones/economia2.png"),
  },
  {
    chave: 'metas',
    rotulo: 'Metas',
    icone: require("../../../../assets/icones/check.png"),
  },
  {
    chave: 'fab',
    rotulo: 'Abrir ações rápidas',
    icone: '+',
  },
  {
    chave: 'calendario',
    rotulo: 'Calendário',
    icone: require("../../../../assets/icones/calendar2.png"),
  },
  {
    chave: 'planoB',
    rotulo: 'Plano B',
    icone: require("../../../../assets/icones/B.png"),
  },
  {
    // Atalho para a tela de Perfil (antes eram os 3 pontinhos).
    // O desenho é o ícone User do lucide, preenchido (ver mais abaixo),
    // por isso aqui o "icone" é só um marcador.
    chave: 'perfil',
    rotulo: 'Perfil',
    icone: 'perfil',
  },
] as const

// Ações do menu que abre ao tocar no +.
// "chave" é o que chega em aoPress — a navegação de cada uma
// fica a cargo de quem usa o FloatingButton (ex: o _layout.jsx).
const ACOES = [
  { chave: 'novaReceita', IconeSeta: ArrowUp, rotulo: 'Receitas' },
  { chave: 'novaDespesa', IconeSeta: ArrowDown, rotulo: 'Despesas' },
  { chave: 'novoEvento', icone: require("../../../../assets/icones/calendar2.png"), rotulo: 'Novo evento' },
  { chave: 'reservaEmergencia', icone: require("../../../../assets/icones/saco.png"), rotulo: 'Reserva de emergência' },
] as const

export function FloatingButton({
  abaAtiva,
  aoPress,
}: FloatingButtonProps) {

  const { t } = useIdioma()
  const insets = useSafeAreaInsets()

  const insetExtra = insets.bottom > 24 ? insets.bottom : 0

  const styles = useMemo(
    () => getStyles(insetExtra),
    [insetExtra]
  )

  // Controla o menu de ações rápidas que abre ao tocar no +
  const [menuAberto, setMenuAberto] = useState(false)

  const leftTabs = ABAS.slice(0, 3)
  const rightTabs = ABAS.slice(4, 7)

  const web = Platform.OS === 'web'
  const barAltura = web ? styles.maskContainer.height : BAR_H + insetExtra
  const raioCanto = web ? styles.barra.borderTopLeftRadius : 20
  const idComponente = useId()
  const idMascara = web ? `navMask-${idComponente}` : 'navMask'

  const recorteBarra = (
    <Svg width="100%" height={barAltura}>
      <Defs>
        <Mask id={idMascara} x="0" y="0" width="100%" height={barAltura}>
          <Rect width="100%" height={barAltura} fill="white" rx={raioCanto} />
          {web && (
            <Rect y={raioCanto} width="100%" height={barAltura - raioCanto} fill="white" />
          )}
          <Circle cx="50%" cy="0" r={NOTCH_R} fill="black" />
        </Mask>
      </Defs>
      <Rect
        width="100%"
        height={barAltura}
        fill={web ? Cores.fundo.navBarra : 'white'}
        mask={`url(#${idMascara})`}
      />
    </Svg>
  )

  function acionarMenu(chave: string) {
    setMenuAberto(false)
    aoPress(chave)
  }

  // ── Posições em arco (meia-lua) ao redor do + ──────────────
  // Ângulos em graus (0° = direita, 90° = topo, 180° = esquerda),
  // distribuídos da esquerda pra direita. Cada botão tem raio e ângulo
  // próprios: os dois de fora ficam mais baixos e mais afastados, e os
  // dois de dentro mais altos, pra o texto de um não ficar por cima do
  // círculo do vizinho (o rótulo "Reserva de emergência" ocupa 2 linhas).
  const POSICOES_ARCO = [
    { raio: 130, angulo: 166 },
    { raio: 125, angulo: 115 },
    { raio: 125, angulo: 65 },
    { raio: 130, angulo: 14 },
  ]
  // Altura aproximada do centro do botão + (soma do recuo do
  // dispositivo, já que o próprio + também sobe nesse caso).
  const CENTRO_FAB_BOTTOM = 77 + insetExtra

  return (
    <View style={styles.container}>

      {/* MENU DE AÇÕES RÁPIDAS */}

      <Modal
        transparent
        visible={menuAberto}
        animationType="fade"
        onRequestClose={() => setMenuAberto(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMenuAberto(false)}
          accessibilityRole="button" accessibilityLabel={t('Fechar ações rápidas')} />

        {ACOES.map((acao, indice) => {
          const { raio, angulo } = POSICOES_ARCO[indice]
          const anguloRad = (angulo * Math.PI) / 180
          const dx = raio * Math.cos(anguloRad)
          const dy = raio * Math.sin(anguloRad)

          return (
            <TouchableOpacity
              key={acao.chave}
              style={[
                styles.menuBotaoArco,
                {
                  left: '50%',
                  bottom: CENTRO_FAB_BOTTOM + dy - 29,
                  // metade da largura do botão (100) pra centralizar no +
                  transform: [{ translateX: dx - 50 }],
                },
              ]}
              onPress={() => acionarMenu(acao.chave)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t(acao.rotulo)}
            >
              <View style={styles.menuCirculo}>
                {'IconeSeta' in acao && acao.IconeSeta ? (
                  // Mesmas setas (lucide, pontas arredondadas) dos cards
                  // Receitas e Despesas da Home
                  <acao.IconeSeta
                    size={28}
                    strokeWidth={2.5}
                    color={Cores.roxo.principal}
                  />
                ) : 'icone' in acao ? (
                  <Image source={acao.icone} style={styles.menuIcone} />
                ) : null}
              </View>
              <Text style={styles.menuTexto}>{t(acao.rotulo)}</Text>
            </TouchableOpacity>
          )
        })}
      </Modal>


      {/* BARRA COM RECORTE CENTRAL */}

      {web ? (
        // Na web, MaskedView exibe apenas a máscara. O SVG já traz a cor da barra.
        <View style={[styles.maskContainer, { pointerEvents: 'none' }]}>
          {recorteBarra}
        </View>
      ) : (
        <MaskedViewJsx style={styles.maskContainer} maskElement={recorteBarra}>
          <View style={styles.barra} />
        </MaskedViewJsx>
      )}


      {/* ÍCONES */}

      <View style={styles.conteudo}>

        {/* ESQUERDA */}

        <View style={styles.grupo}>

          {leftTabs.map((aba) => (

            <TouchableOpacity
              key={aba.chave}
              style={styles.aba}
              onPress={() => aoPress(aba.chave)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t(aba.rotulo)}
              accessibilityState={{ selected: abaAtiva === aba.chave }}
            >

              <Image
                source={aba.icone}
                style={[
                  styles.icone,
                  abaAtiva === aba.chave && styles.iconeAtivo,
                ]}
              />

            </TouchableOpacity>

          ))}

        </View>


        {/* ESPAÇO DO FAB */}

        <View
          style={{
            width: FAB_R * 2 + 50,
          }}
        />


        {/* DIREITA */}

        <View style={styles.grupo}>

          {rightTabs.map((aba) => (

            <TouchableOpacity
              key={aba.chave}
              style={styles.aba}
              onPress={() => aoPress(aba.chave)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t(aba.rotulo)}
              accessibilityState={{ selected: abaAtiva === aba.chave }}
            >

              {aba.chave === 'perfil' ? (

                // Silhueta preenchida e simétrica (mesmo peso dos outros
                // ícones). A cor muda no Svg; a transparência fica no wrapper
                <View
                  style={[
                    styles.perfilIcone,
                    abaAtiva === aba.chave && styles.perfilIconeAtivo,
                  ]}
                >
                  <User
                    size={27}
                    strokeWidth={2}
                    color={abaAtiva === aba.chave ? Cores.destaque.limao : '#7E3BED'}
                    fill={abaAtiva === aba.chave ? Cores.destaque.limao : '#7E3BED'}
                  />
                </View>

              ) : (

                <Image
                  source={aba.icone}
                  style={[
                    styles.icone,
                    // O B.png é de um roxo mais escuro: pinta com o mesmo
                    // roxo dos outros ícones
                    aba.chave === 'planoB' && styles.iconePlanoB,
                    abaAtiva === aba.chave &&
                      styles.iconeAtivo,
                  ]}
                />

              )}

            </TouchableOpacity>

          ))}

        </View>

      </View>


      {/* BOTÃO + */}

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setMenuAberto(true)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={t('Abrir ações rápidas')}
      >

        <Text style={styles.fabIcone}>
          +
        </Text>

      </TouchableOpacity>

    </View>
  )
}
