import { isRunningInExpoGo } from "expo";
import { Image, Platform, Text } from "react-native";

import { googleIdToken } from "../../services/google";
import { Button } from "./Button";

export type GoogleButtonProps = {
  titulo?: string;
  modo?: "vincular";
  locale?: string;
  disabled: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  onCredential: (idToken: string) => Promise<void>;
};

export function GoogleButton({ titulo = "Entrar com Google", disabled, run, onCredential }: GoogleButtonProps) {
  const configurado = Boolean(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim()) &&
    (Platform.OS !== "ios" || Boolean(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim()));

  if (isRunningInExpoGo() || !configurado) {
    return (
      <Text style={{ color: "#e0c8f4", textAlign: "center" }}>
        {isRunningInExpoGo()
          ? "Para usar o Google, abra o aplicativo Finnitus instalado."
          : "O acesso Google está indisponível nesta instalação."}
      </Text>
    );
  }

  function selecionarConta() {
    void run(async () => {
      const idToken = await googleIdToken();
      if (idToken) await onCredential(idToken);
    });
  }

  return (
    <Button
      titulo={titulo}
      variante="outline"
      disabled={disabled}
      onPress={selecionarConta}
      icone={
        <Image
          source={require("../../../assets/icones/google.png")}
          style={{ width: 20, height: 20, marginRight: 8, resizeMode: "contain" }}
        />
      }
    />
  );
}
