import { useJogo } from '../store';
import { CriarEmpresa } from './CriarEmpresa';
import { Frota } from './Frota';
import { Layout } from './Layout';
import { Mapa } from './Mapa';
import { Painel } from './Painel';
import { Pessoas } from './Pessoas';
import { Rotas } from './Rotas';

export function App() {
  const jogo = useJogo((s) => s.jogo);
  const tela = useJogo((s) => s.tela);
  if (!jogo) return <CriarEmpresa />;
  const telas = { painel: Painel, mapa: Mapa, frota: Frota, rotas: Rotas, pessoas: Pessoas } as const;
  const Tela = telas[tela];
  const conteudo = <Tela jogo={jogo} />;
  return <Layout jogo={jogo}>{conteudo}</Layout>;
}
