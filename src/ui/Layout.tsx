import type { ReactNode } from 'react';
import { rotuloData, type GameState } from '../sim';
import { useJogo, type Tela } from '../store';
import { formatarMoeda } from './formato';

const ABAS: { id: Tela; rotulo: string }[] = [
  { id: 'painel', rotulo: 'Painel' },
  { id: 'frota', rotulo: 'Frota' },
  { id: 'rotas', rotulo: 'Rotas' },
  { id: 'pessoas', rotulo: 'Pessoas' },
];

export function Layout({ jogo, children }: { jogo: GameState; children: ReactNode }) {
  const tela = useJogo((s) => s.tela);
  const irPara = useJogo((s) => s.irPara);
  const avancar = useJogo((s) => s.avancar);
  const aviso = useJogo((s) => s.aviso);

  return (
    <div className="pagina-jogo">
      <header className="topo">
        <p className="marca" aria-hidden="true">
          ROTA <span>BRASIL</span>
        </p>
        <dl className="topo-status">
          <div>
            <dt>Empresa</dt>
            <dd>{jogo.empresa.nome}</dd>
          </div>
          <div>
            <dt>Data</dt>
            <dd>{rotuloData(jogo.semana)}</dd>
          </div>
          <div>
            <dt>Caixa</dt>
            <dd className={jogo.caixa < 0 ? 'negativo' : ''}>{formatarMoeda(jogo.caixa)}</dd>
          </div>
        </dl>
        <button type="button" className="botao-avancar" onClick={avancar}>
          Avançar semana
        </button>
      </header>
      <nav className="abas" aria-label="Seções">
        <ul>
          {ABAS.map((a) => (
            <li key={a.id}>
              <button type="button" aria-current={tela === a.id ? 'page' : undefined} onClick={() => irPara(a.id)}>
                {a.rotulo}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="aviso-regiao" role="status" aria-live="polite">
        {aviso && (
          <p key={aviso.n} className={`aviso aviso-${aviso.tipo}`}>
            {aviso.texto}
          </p>
        )}
      </div>
      <main className="conteudo">{children}</main>
    </div>
  );
}
