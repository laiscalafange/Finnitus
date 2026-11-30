import { CATEGORIAS_ENTRADA, CATEGORIAS_GASTO } from "../features/menuMais/constants";
import { api } from "./api";

type TipoCategoria = "RECEITA" | "DESPESA";

type CategoriaPadrao = {
  id_Categoria: number;
  nome: string;
  tipo: TipoCategoria;
};

function normalizarNome(nome: string) {
  return nome.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function opcoesPorTipo(tipo: TipoCategoria) {
  const opcoes = tipo === "RECEITA" ? CATEGORIAS_ENTRADA : CATEGORIAS_GASTO;
  return opcoes.flatMap((opcao) => [opcao, ...(opcao.extras ?? [])]);
}

export function idDaCategoriaNaTela(tipo: TipoCategoria, nome?: string) {
  if (!nome) return "";
  const normalizado = normalizarNome(nome);
  return opcoesPorTipo(tipo).find((opcao) => normalizarNome(opcao.rotulo) === normalizado)?.id ?? "";
}

export async function resolverCategoriaLancamento(
  tipo: TipoCategoria,
  idNaTela: string,
  nomeInformado?: string,
) {
  if (idNaTela.startsWith("personalizada-")) {
    const id = Number(idNaTela.slice("personalizada-".length));
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error("Categoria personalizada inválida.");
    }
    return { id_Categoria: null, id_CategoriaPersonalizada: id };
  }

  const nome = opcoesPorTipo(tipo).find((opcao) => opcao.id === idNaTela)?.rotulo ?? nomeInformado;
  if (!nome) throw new Error("Selecione uma categoria válida.");

  const { data } = await api.get<CategoriaPadrao[]>("/categorias");
  const categorias = data.filter((categoria) => categoria.tipo === tipo);
  const normalizado = normalizarNome(nome);
  const categoria = categorias.find((item) => item.nome === nome)
    ?? categorias.find((item) => normalizarNome(item.nome) === normalizado);
  if (!categoria) throw new Error(`A categoria "${nome}" está indisponível.`);

  return { id_Categoria: categoria.id_Categoria, id_CategoriaPersonalizada: null };
}
