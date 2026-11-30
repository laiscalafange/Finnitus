import { Redirect } from "expo-router";
import { useAuth } from "../features/authContext";

const rotasConfiguracaoInicial = {
  FINANCAS: "/configuracaoInicial/FinancialData",
  RESERVA: "/configuracaoInicial/FutureSavings",
  METAS: "/configuracaoInicial/FutureGoals",
  VISAO: "/configuracaoInicial/FutureVision",
};

export default function Index() {
  const { user, senhaRedefinida } = useAuth();

  if (!user) {
    if (senhaRedefinida) {
      return (
        <Redirect
          href={{
            pathname: "/login",
            params: { redefinida: "1" },
          }}
        />
      );
    }

    return <Redirect href="/onboarding/BemVindo" />;
  }

  return <Redirect href={rotasConfiguracaoInicial[user.etapaConfiguracaoInicial] ?? "/paginaInicial"} />;
}
