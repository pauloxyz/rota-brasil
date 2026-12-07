import { useJogo } from '../store';
import { Consultora } from './Consultora';
import { CriarEmpresa } from './CriarEmpresa';
import { Falencia } from './Falencia';
import { Financas } from './Financas';
import { Frota } from './Frota';
import { Layout } from './Layout';
import { Mapa } from './Mapa';
import { Painel } from './Painel';
import { Pessoas } from './Pessoas';
import { ResumoSemana } from './ResumoSemana';
import { Rotas } from './Rotas';

export function App() {
  const jogo = useJogo((s) => s.jogo);
  const tela = useJogo((s) => s.tela);
  if (!jogo) return <CriarEmpresa />;
  if (jogo.encerrada) return <Falencia jogo={jogo} />;
  const telas = { painel: Painel, mapa: Mapa, frota: Frota, rotas: Rotas, pessoas: Pessoas, financas: Financas, consultora: Consultora, semana: ResumoSemana } as const;
  const Tela = telas[tela];
  const conteudo = <Tela jogo={jogo} />;
  return <Layout jogo={jogo}>{conteudo}</Layout>;
}
