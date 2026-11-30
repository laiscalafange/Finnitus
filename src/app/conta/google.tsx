import { useState } from "react";
import { ScrollView, View } from "react-native";

import { useAuth } from "../../features/authContext";
import { useIdioma } from "../../features/idioma";
import { authService } from "../../services/auth";
import { BackgroundGradient } from "../../shared/components/backgroundGradient";
import { GoogleButton } from "../../shared/components/GoogleButton";
import { HeaderInterno } from "../../shared/components/Header";
import { Input } from "../../shared/components/Input";
import { Text } from "../../shared/components/Texto";
import { useAuthAction } from "../../shared/hooks/useAuthAction";
import { styles } from "../../styles/configuracoes";

export default function ContaGoogle() {
  const { user, updateUser } = useAuth();
  const { t, idioma } = useIdioma();
  const { busy, error, run, clearError } = useAuthAction();
  const [senha, setSenha] = useState("");

  async function vincular(idToken: string) {
    const atualizado = await authService.vincularGoogle(idToken, senha);
    setSenha("");
    updateUser(atualizado);
  }

  return (
    <View style={styles.container}>
      <BackgroundGradient variante="funcional" />
      <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
        <HeaderInterno titulo={t("Conta Google")} />
        <View style={{ gap: 16 }}>
          {user?.googleVinculado ? (
            <Text style={{ color: "#e0c8f4" }}>{t("A conta Google está vinculada ao seu acesso.")}</Text>
          ) : (
            <>
              <Text style={{ color: "#e0c8f4" }}>
                {t("Confirme sua senha do Finnitus e escolha a conta Google com o mesmo e-mail cadastrado.")}
              </Text>
              <Input
                label={t("Senha atual")}
                placeholder={t("Digite sua senha do Finnitus")}
                value={senha}
                secureTextEntry
                autoComplete="current-password"
                editable={!busy}
                onChangeText={(valor) => {
                  setSenha(valor);
                  clearError();
                }}
              />
              {error ? <Text style={{ color: "#ffacb8" }} accessibilityRole="alert">{error}</Text> : null}
              <GoogleButton titulo={t("Vincular Google")} modo="vincular" locale={idioma} disabled={busy || !senha} run={run} onCredential={vincular} />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
