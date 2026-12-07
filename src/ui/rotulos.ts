import { cidade, FRETE, type CategoriaLancamento, type Rota, type TipoCarga } from '../sim';

export const ROTULO_CATEGORIA: Record<CategoriaLancamento, string> = {
  'receita-frete': 'Fretes spot',
  'receita-contrato': 'Fretes de contrato',
  diesel: 'Diesel',
  pedagio: 'Pedágio',
  manutencao: 'Manutenção',
  pneus: 'Pneus',
  motoristas: 'Salários dos motoristas',
  'horas-extras': 'Horas extras',
  terceirizados: 'Terceirizados',
  treinamento: 'Treinamento',
  contratacao: 'Contratações',
  rescisao: 'Rescisões',
  'multa-jornada': 'Multas de jornada',
  estrutura: 'Estrutura por caminhão',
  filiais: 'Sede e filiais',
  'abertura-filial': 'Abertura de filiais',
  revisao: 'Revisões',
  quebra: 'Quebras',
  assalto: 'Assaltos (franquia)',
  'multa-peso': 'Multas de excesso de peso',
  'venda-veiculo': 'Venda de veículos',
  'compra-veiculo': 'Compra de veículos',
  juros: 'Juros',
  amortizacao: 'Amortização de dívidas',
  arrendamento: 'Arrendamento',
  'multa-contratual': 'Multas contratuais',
  seguro: 'Seguro',
  ipva: 'IPVA',
  depreciacao: 'Depreciação',
  emprestimo: 'Empréstimos recebidos',
  'administrador-judicial': 'Administrador judicial',
  'desconto-recuperacao': 'Desconto dos credores',
};

export const nomeCarga = (c: TipoCarga) => FRETE[c].nome;

export function nomeCidade(id: string): string {
  const c = cidade(id);
  return `${c.nome} (${c.uf})`;
}

export function nomeRota(r: Pick<Rota, 'origemId' | 'destinoId'>): string {
  return `${cidade(r.origemId).nome} → ${cidade(r.destinoId).nome}`;
}
