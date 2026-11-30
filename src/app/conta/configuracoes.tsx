import { useIdioma } from "@/features/idioma";

import {
  View,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { Text } from "@/shared/components/Texto";

import { useRouter } from "expo-router";

import {
  SlidersHorizontal,
  Bell,
  Palette,
  ChevronRight,
  Link2,
} from "lucide-react-native";

import { HeaderInterno } from "../../shared/components/Header";
import { BackgroundGradient } from "@/shared/components/backgroundGradient";
import { Card } from "../../shared/components/Cards";

import { Cores } from "../../shared/constants/Cores";
import { styles } from "../../styles/configuracoes";

const ITENS = [
  {
    id: "preferencias",
    label: "Preferências",
    icon: SlidersHorizontal,
    rota: "/conta/preferencias",
  },
  {
    id: "alertas",
    label: "Alertas e notificações",
    icon: Bell,
    rota: "/conta/alertasNotificacoes",
  },
  {
    id: "aparencia",
    label: "Aparência",
    icon: Palette,
    rota: "/conta/aparencia",
  },
  {
    id: "google",
    label: "Conta Google",
    icon: Link2,
    rota: "/conta/google",
  },
] as const;

export default function Configuracoes() {
  const { t } = useIdioma();
  const router = useRouter();

  return (
    <View style={styles.container}>
      <BackgroundGradient variante="funcional" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.conteudo}
      >
        <HeaderInterno titulo={t("Configurações")} />

        <View style={styles.lista}>
          {ITENS.map(({ id, label, icon: Icone, rota }) => (
            <TouchableOpacity
              key={id}
              activeOpacity={0.85}
              onPress={() => router.push(rota)}
            >
              <Card
                gradiente={[
                  "rgba(44, 27, 67, 0.83)",
                  "rgba(33, 18, 53, 0.8)",
                ]}
                style={styles.card}
              >
                <View style={styles.linha}>
                  <View style={styles.iconeCirculo}>
                    <Icone
                      size={20}
                      color={Cores.destaque.limao}
                    />
                  </View>

                  <Text style={styles.rotulo}>
                    {t(label)}
                  </Text>

                  <ChevronRight
                    size={19}
                    color="#BFA7DD"
                  />
                </View>
              </Card>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
