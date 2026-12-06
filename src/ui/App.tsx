import { useJogo } from '../store';
import { CriarEmpresa } from './CriarEmpresa';
import { Frota } from './Frota';
import { Layout } from './Layout';
import { Painel } from './Painel';

export function App() {
  const jogo = useJogo((s) => s.jogo);
  const tela = useJogo((s) => s.tela);
  if (!jogo) return <CriarEmpresa />;
  return <Layout jogo={jogo}>{tela === 'frota' ? <Frota jogo={jogo} /> : <Painel jogo={jogo} />}</Layout>;
}
