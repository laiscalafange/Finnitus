import { Router, type Request } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { operarContaRecorrente, validarDataRealizada, type OperacaoConta, type TipoConta } from "../services/contasRecorrentes.service.js";
import { HttpError } from "../utils/errors.js";
import { objectBody, text } from "../utils/validation.js";

const router = Router();
router.use(authMiddleware);

function parametros(req: Request): [number, TipoConta, number, string] {
  const { tipo, competencia } = req.params;
  const id = Number(req.params.id);
  if (!req.userId) throw new HttpError(401, "Usuário não autenticado.");
  if ((tipo !== "receita" && tipo !== "despesa") || !Number.isInteger(id) || id < 1 || id > 2_147_483_647) {
    throw new HttpError(400, "Informe uma conta válida.");
  }
  if (typeof competencia !== "string" || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(competencia) || competencia === "9999-12") {
    throw new HttpError(400, "Informe uma competência no formato AAAA-MM.");
  }
  return [req.userId, tipo, id, competencia];
}

function valorMonetario(valor: unknown): number {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0 || valor > 99_999_999.99 || Math.round(valor * 100) / 100 !== valor) {
    throw new HttpError(400, "Informe um valor válido com até duas casas decimais.");
  }
  return valor;
}

router.post("/:tipo/:id/:competencia/baixa", async (req, res) => {
  const dados = objectBody(req.body);
  const baixa = await operarContaRecorrente(...parametros(req), {
    tipo: "baixa",
    valorRealizado: valorMonetario(dados.valorRealizado),
    dataRealizada: validarDataRealizada(dados.dataRealizada),
  });
  res.status(201).json(baixa);
});

router.put("/:tipo/:id/:competencia", async (req, res) => {
  const params = parametros(req);
  const dados = objectBody(req.body);
  const { dia, observacao, tipoRecebimento } = dados;
  if (typeof dia !== "number" || !Number.isInteger(dia) || dia < 1 || dia > 31) {
    throw new HttpError(400, "Informe um dia entre 1 e 31.");
  }
  if (tipoRecebimento != null && (params[1] !== "receita" || (tipoRecebimento !== "integral" && tipoRecebimento !== "parcial" && tipoRecebimento !== "adiantamento"))) {
    throw new HttpError(400, "Informe um tipo de recebimento válido.");
  }
  const edicao: OperacaoConta = {
    tipo: "editar",
    nome: text(dados.nome, "Nome", 1, 255),
    valorPrevisto: valorMonetario(dados.valor),
    dia,
    observacao: observacao == null ? null : text(observacao, "Observação", 0, 255) || null,
    tipoRecebimento: tipoRecebimento ?? null,
  };
  res.json(await operarContaRecorrente(...params, edicao));
});

router.delete("/:tipo/:id/:competencia", async (req, res) => {
  res.json(await operarContaRecorrente(...parametros(req), { tipo: "encerrar" }));
});

export default router;
