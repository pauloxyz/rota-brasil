import { useEffect, useRef } from 'react';
import { METAS, NIVEIS, resultadoRecente, rotuloData, type GameState } from '../sim';
import { useJogo } from '../store';
import { formatarMoeda } from './formato';

export function Falencia({ jogo }: { jogo: GameState }) {
  const abandonar = useJogo((s) => s.abandonarPartida);
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  const fim = jogo.encerrada!;
  return (
    <main className="pagina-falencia">
      <section className="cartao" aria-labelledby="t-falencia">
        <p className="marca escura" aria-hidden="true">
          ROTA <span>BRASIL</span>
        </p>
        <h1 id="t-falencia" ref={titulo} tabIndex={-1}>
          {jogo.empresa.nome} faliu
        </h1>
        <p>{fim.motivo}</p>
        <ul className="lista-dados">
          <li className="linha-valor">
            <span>Encerramento</span>
            <strong>{rotuloData(fim.semana)}</strong>
          </li>
          <li className="linha-valor">
            <span>Semanas de operação</span>
            <strong>{fim.semana}</strong>
          </li>
          <li className="linha-valor">
            <span>Nível alcançado</span>
            <strong>{NIVEIS[jogo.nivel].rotulo}</strong>
          </li>
          <li className="linha-valor">
            <span>Resultado das últimas 12 semanas</span>
            <strong className={resultadoRecente(jogo, METAS.janelaSemanas) < 0 ? 'negativo' : ''}>{formatarMoeda(resultadoRecente(jogo, METAS.janelaSemanas))}</strong>
          </li>
        </ul>
        <button type="button" className="botao-principal" onClick={abandonar}>
          Fundar nova empresa
        </button>
      </section>
    </main>
  );
}
