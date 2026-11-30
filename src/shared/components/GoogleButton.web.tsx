import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Text } from "react-native";

import { Button } from "./Button";
import type { GoogleButtonProps } from "./GoogleButton";

type GoogleIdentity = {
  initialize: (config: {
    client_id: string;
    ux_mode: "popup";
    callback: (response: { credential?: string; state?: string }) => void;
  }) => void;
  renderButton: (element: HTMLElement, config: {
    state: string;
    theme: "outline";
    size: "large";
    text: "signin_with" | "continue_with";
    locale: string;
  }) => void;
};

const clientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
// O SDK inicializa uma vez por página. O estado identifica o botão que abriu a janela.
const callbacks = new Map<string, (credential: string) => void>();
let sequencia = 0;
let identidade: Promise<GoogleIdentity> | undefined;

function carregarGoogle(clientId: string): Promise<GoogleIdentity> {
  identidade ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    function falhou() {
      script.onload = null;
      script.onerror = null;
      script.remove();
      reject(new Error("O Google está indisponível neste navegador."));
    }
    const tempoLimite = setTimeout(falhou, 15000);
    script.onerror = () => {
      clearTimeout(tempoLimite);
      falhou();
    };
    script.onload = () => {
      clearTimeout(tempoLimite);
      script.onload = null;
      script.onerror = null;
      const google = (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google;
      const api = google?.accounts?.id;
      if (!api) {
        falhou();
        return;
      }
      try {
        api.initialize({
          client_id: clientId,
          ux_mode: "popup",
          callback: ({ credential, state }) => {
            if (credential && state) callbacks.get(state)?.(credential);
          },
        });
        resolve(api);
      } catch {
        falhou();
      }
    };
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    identidade = undefined;
    throw error;
  });
  return identidade;
}

export function GoogleButton({ titulo = "Entrar com Google", modo, locale = "pt-BR", disabled, run, onCredential }: GoogleButtonProps) {
  const elemento = useRef<HTMLDivElement | null>(null);
  const acao = useRef({ run, onCredential, disabled });
  const [falhou, setFalhou] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    acao.current = { run, onCredential, disabled };
  }, [run, onCredential, disabled]);

  useFocusEffect(useCallback(() => {
    const destino = elemento.current;
    if (!destino || !clientId || disabled) return;

    const state = String(++sequencia);
    let ativo = true;
    callbacks.set(state, (token) => {
      const callback = acao.current;
      if (!callback.disabled) void callback.run(() => callback.onCredential(token));
    });

    void carregarGoogle(clientId).then((api) => {
      if (!ativo) return;
      api.renderButton(destino, {
        state,
        theme: "outline",
        size: "large",
        text: modo === "vincular" ? "continue_with" : "signin_with",
        locale,
      });
      setFalhou(false);
      setCarregando(false);
    }).catch(() => {
      if (ativo) {
        setFalhou(true);
        setCarregando(false);
      }
    });

    return () => {
      ativo = false;
      callbacks.delete(state);
      destino.replaceChildren();
    };
  }, [disabled, tentativa, modo, locale]));

  if (!clientId) {
    return <Text style={{ color: "#e0c8f4", textAlign: "center" }}>O acesso Google está indisponível neste ambiente.</Text>;
  }

  if (disabled) return <Button titulo={titulo} variante="outline" disabled />;

  return (
    <>
      <div ref={elemento} style={{ display: "flex", justifyContent: "center", minHeight: 40 }} />
      {carregando ? (
        <Text accessibilityLiveRegion="polite" style={{ color: "#e0c8f4", textAlign: "center" }}>
          Carregando o acesso Google…
        </Text>
      ) : null}
      {falhou ? (
        <Button titulo="Tentar carregar o Google novamente" variante="outline" onPress={() => {
          setFalhou(false);
          setCarregando(true);
          setTentativa((atual) => atual + 1);
        }} />
      ) : null}
    </>
  );
}
