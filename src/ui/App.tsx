import { useJogo } from '../store';
import { CriarEmpresa } from './CriarEmpresa';
import { Frota } from './Frota';
import { Layout } from './Layout';
import { Painel } from './Painel';
import { Rotas } from './Rotas';

export function App() {
  const jogo = useJogo((s) => s.jogo);
  const tela = useJogo((s) => s.tela);
  if (!jogo) return <CriarEmpresa />;
  const conteudo = tela === 'frota' ? <Frota jogo={jogo} /> : tela === 'rotas' ? <Rotas jogo={jogo} /> : <Painel jogo={jogo} />;
  return <Layout jogo={jogo}>{conteudo}</Layout>;
}
