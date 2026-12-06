import { cidade, DIFICULDADES, rotuloData, type GameState } from '../sim';
import { useJogo } from '../store';
import { formatarMoeda } from './formato';
import { MapaBrasil } from './MapaBrasil';

export function Painel({ jogo }: { jogo: GameState }) {
  const abandonar = useJogo((s) => s.abandonarPartida);
  const sede = jogo.filiais.find((f) => f.sede);
  const cidadeSede = sede ? cidade(sede.cidadeId) : null;

  function confirmarAbandono() {
    if (window.confirm('Abandonar esta empresa? O progresso salvo será apagado.')) abandonar();
  }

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
      </header>
      <main className="painel">
        <h1>Painel</h1>
        <section className="cartao" aria-labelledby="t-empresa">
          <h2 id="t-empresa">{jogo.empresa.nome}</h2>
          <ul className="lista-dados">
            <li>
              Sede: <strong>{cidadeSede ? `${cidadeSede.nome} (${cidadeSede.uf})` : '—'}</strong>
            </li>
            <li>
              Dificuldade: <strong>{DIFICULDADES[jogo.empresa.dificuldade].rotulo}</strong>
            </li>
            <li>
              Filiais: <strong>{jogo.filiais.length}</strong>
            </li>
            <li>
              Semente: <strong>{jogo.semente}</strong>
            </li>
          </ul>
          <button type="button" className="botao-secundario" onClick={confirmarAbandono}>
            Abandonar empresa
          </button>
        </section>
        <section className="cartao" aria-labelledby="t-mapa">
          <h2 id="t-mapa">Sua base</h2>
          <MapaBrasil titulo={`Mapa do Brasil com a sede em ${cidadeSede?.nome ?? '—'}`} selecionada={sede?.cidadeId} />
        </section>
      </main>
    </div>
  );
}
