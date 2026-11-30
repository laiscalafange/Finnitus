CREATE TYPE "TipoRecebimentoConta" AS ENUM ('integral', 'parcial', 'adiantamento');

ALTER TABLE "Receita" ADD COLUMN "competencia_fim" CHAR(7),
    ADD COLUMN "tipo_recebimento" "TipoRecebimentoConta";
ALTER TABLE "Despesa" ADD COLUMN "competencia_fim" CHAR(7);

CREATE TABLE "CompetenciaConta" (
    "id" SERIAL PRIMARY KEY,
    "id_Receita" INTEGER REFERENCES "Receita"("id_Receita") ON DELETE CASCADE ON UPDATE CASCADE,
    "id_Despesa" INTEGER REFERENCES "Despesa"("id_Despesa") ON DELETE CASCADE ON UPDATE CASCADE,
    "competencia" CHAR(7) NOT NULL,
    "nome" VARCHAR(255),
    "dia" INTEGER,
    "valorPrevisto" DECIMAL(10,2),
    "observacao" VARCHAR(255),
    "tipoRecebimento" "TipoRecebimentoConta",
    "alteradaEm" TIMESTAMP(3),
    "dataRealizada" DATE,
    "valorRealizado" DECIMAL(10,2),
    "valorPrevistoBaixa" DECIMAL(10,2),
    "registradaEm" TIMESTAMP(3),
    CONSTRAINT "CompetenciaConta_um_lancamento_check" CHECK (num_nonnulls("id_Receita", "id_Despesa") = 1),
    CONSTRAINT "CompetenciaConta_mes_check" CHECK ("competencia" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    CONSTRAINT "CompetenciaConta_dia_check" CHECK ("dia" BETWEEN 1 AND 31),
    CONSTRAINT "CompetenciaConta_vigencia_completa_check" CHECK (num_nonnulls("nome", "dia", "valorPrevisto", "alteradaEm") IN (0, 4)),
    CONSTRAINT "CompetenciaConta_baixa_completa_check" CHECK (num_nonnulls("dataRealizada", "valorRealizado", "valorPrevistoBaixa", "registradaEm") IN (0, 4))
);

CREATE UNIQUE INDEX "CompetenciaConta_id_Receita_competencia_key" ON "CompetenciaConta"("id_Receita", "competencia");
CREATE UNIQUE INDEX "CompetenciaConta_id_Despesa_competencia_key" ON "CompetenciaConta"("id_Despesa", "competencia");
CREATE INDEX "CompetenciaConta_dataRealizada_idx" ON "CompetenciaConta"("dataRealizada");
