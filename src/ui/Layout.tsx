import type { ReactNode } from 'react';
import { diagnosticar, emRecuperacao, greveAtiva, regioesComChuva, rotuloData, semanasAteFalencia, type GameState } from '../sim';
import { useJogo, type Tela } from '../store';
import { formatarMoeda, formatarPrecoLitro } from './formato';

const ABAS: { id: Tela; rotulo: string }[] = [
  { id: 'painel', rotulo: 'Painel' },
  { id: 'semana', rotulo: 'Semana' },
  { id: 'mapa', rotulo: 'Mapa' },
  { id: 'frota', rotulo: 'Frota' },
  { id: 'rotas', rotulo: 'Rotas' },
  { id: 'pessoas', rotulo: 'Pessoas' },
  { id: 'financas', rotulo: 'Finanças' },
  { id: 'consultora', rotulo: 'Consultora' },
];

export function Layout({ jogo, children }: { jogo: GameState; children: ReactNode }) {
  const tela = useJogo((s) => s.tela);
  const irPara = useJogo((s) => s.irPara);
  const avancar = useJogo((s) => s.avancar);
  const aviso = useJogo((s) => s.aviso);
  const urgentes = diagnosticar(jogo).filter((d) => d.gravidade !== 'baixa').length;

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
            <dt>Diesel</dt>
            <dd>{formatarPrecoLitro(jogo.diesel)}</dd>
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
                {a.id === 'consultora' && urgentes > 0 && (
                  <span className="contador">
                    {urgentes}
                    <span className="sr-only"> {urgentes === 1 ? 'alerta' : 'alertas'}</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <AlertaFinanceiro jogo={jogo} />
      <EventosAtivos jogo={jogo} />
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

function EventosAtivos({ jogo }: { jogo: GameState }) {
  const chuva = [...regioesComChuva(jogo)];
  const greve = greveAtiva(jogo);
  if (!greve && chuva.length === 0) return null;
  return (
    <section className="faixa-eventos" aria-label="Eventos em curso">
      <ul aria-label="Eventos em curso">
        {greve && <li>Greve dos caminhoneiros em curso: a frota quase não roda.</li>}
        {chuva.map((r) => (
          <li key={r}>Chuva forte e estradas interditadas: {r}.</li>
        ))}
      </ul>
    </section>
  );
}

function AlertaFinanceiro({ jogo }: { jogo: GameState }) {
  const irPara = useJogo((s) => s.irPara);
  const prazo = semanasAteFalencia(jogo);
  if (prazo === null && !emRecuperacao(jogo)) return null;
  return (
    <section className={prazo !== null ? 'faixa-crise' : 'faixa-eventos'} aria-label="Situação financeira">
      <p>
        {prazo !== null
          ? `Crise de caixa: ${prazo} ${prazo === 1 ? 'semana' : 'semanas'} para regularizar antes da falência.`
          : `Em recuperação judicial até ${rotuloData(jogo.recuperacao!.ate)}.`}{' '}
        <button type="button" className="botao-link-claro" onClick={() => irPara('financas')}>
          Ver finanças
        </button>
      </p>
    </section>
  );
}
