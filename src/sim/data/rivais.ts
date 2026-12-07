/** Transportadoras rivais fictícias. Força 1 = média. */
export interface RivalBase {
  id: string;
  nome: string;
  sedeId: string;
  forca: number;
  perfil: string;
}

export const RIVAIS: readonly RivalBase[] = [
  { id: 'transvale', nome: 'Transvale Cargas', sedeId: 'sao-paulo', forca: 1.4, perfil: 'Gigante paulista, briga por preço em qualquer rota do Sudeste.' },
  { id: 'rodosul', nome: 'Rodosul Logística', sedeId: 'porto-alegre', forca: 1.0, perfil: 'Forte no Sul, especialista em frigoríficos e indústria.' },
  { id: 'cerrado', nome: 'Cerrado Express', sedeId: 'goiania', forca: 1.1, perfil: 'Nasceu no agronegócio; ataca rotas de grãos na safra.' },
  { id: 'atlantico', nome: 'Atlântico Norte Transportes', sedeId: 'recife', forca: 0.9, perfil: 'Domina o Nordeste e as rotas de volta para o Sudeste.' },
];

const POR_ID = new Map(RIVAIS.map((r) => [r.id, r]));
export function rival(id: string): RivalBase {
  const r = POR_ID.get(id);
  if (!r) throw new Error(`Rival desconhecido: ${id}`);
  return r;
}
