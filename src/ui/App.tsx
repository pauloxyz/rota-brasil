import { useJogo } from '../store';
import { CriarEmpresa } from './CriarEmpresa';
import { Painel } from './Painel';

export function App() {
  const jogo = useJogo((s) => s.jogo);
  return jogo ? <Painel jogo={jogo} /> : <CriarEmpresa />;
}
