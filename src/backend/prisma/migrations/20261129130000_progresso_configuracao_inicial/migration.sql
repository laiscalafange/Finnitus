CREATE TYPE "EtapaConfiguracaoInicial" AS ENUM ('FINANCAS', 'RESERVA', 'METAS', 'VISAO');

ALTER TABLE "Usuario" ADD COLUMN "etapaConfiguracaoInicial" "EtapaConfiguracaoInicial";
