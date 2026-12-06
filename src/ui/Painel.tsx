import { useState } from 'react';
import { cidade, DIFICULDADES, montarConjuntos, resultadoDaSemana, rotuloData, type GameState } from '../sim';
import { useJogo } from '../store';
import { Confirmar } from './Dialogo';
import { formatarMoeda } from './formato';
import { MapaBrasil } from './MapaBrasil';

export function Painel({ jogo }: { jogo: GameState }) {
  const abandonar = useJogo((s) => s.abandonarPartida);
  const irPara = useJogo((s) => s.irPara);
  const [confirmando, setConfirmando] = useState(false);
  const sede = jogo.filiais.find((f) => f.sede);
  const cidadeSede = sede ? cidade(sede.cidadeId) : null;
  const { conjuntos, avulsos } = montarConjuntos(jogo.frota);
  const ultima = jogo.historico.at(-1);

  return (
    <div className="grade-2">
      <h1 className="titulo-tela">Painel</h1>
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
            Conjuntos prontos para rodar: <strong>{conjuntos.length}</strong>
            {avulsos.length > 0 && (
              <>
                {' '}
                · veículos parados sem par: <strong>{avulsos.length}</strong>
              </>
            )}
          </li>
          <li>
            Semente: <strong>{jogo.semente}</strong>
          </li>
        </ul>
        <div className="acoes-linha">
          <button type="button" className="botao-principal" onClick={() => irPara('frota')}>
            Ver frota
          </button>
          <button type="button" className="botao-secundario" onClick={() => setConfirmando(true)}>
            Abandonar empresa
          </button>
        </div>
      </section>

      <section className="cartao" aria-labelledby="t-semana">
        <h2 id="t-semana">Última semana</h2>
        {ultima ? (
          <>
            <p className="dica">{rotuloData(ultima.semana)}</p>
            <p className="numero-grande">
              Resultado: <span className={resultadoDaSemana(ultima.lancamentos) < 0 ? 'negativo' : 'positivo'}>{formatarMoeda(resultadoDaSemana(ultima.lancamentos))}</span>
            </p>
            <ul className="lista-dados">
              {ultima.lancamentos.map((l, i) => (
                <li key={i} className="linha-valor">
                  <span>{l.descricao}{!l.caixa && ' (sem saída de caixa)'}</span>
                  <strong>{formatarMoeda(l.valor)}</strong>
                </li>
              ))}
            </ul>
            <p>
              Caixa: {formatarMoeda(ultima.caixaInicial)} → <strong>{formatarMoeda(ultima.caixaFinal)}</strong>
            </p>
          </>
        ) : (
          <p>Nenhuma semana fechada ainda. Os fretes chegam na próxima etapa; por enquanto o turno cobra só os custos da frota.</p>
        )}
      </section>

      <section className="cartao largura-total" aria-labelledby="t-mapa">
        <h2 id="t-mapa">Sua base</h2>
        <div className="mapa-pequeno">
          <MapaBrasil titulo={`Mapa do Brasil com a sede em ${cidadeSede?.nome ?? '—'}`} selecionada={sede?.cidadeId} />
        </div>
      </section>

      <Confirmar
        aberto={confirmando}
        titulo="Abandonar empresa?"
        texto={<p>O progresso salvo será apagado e você volta para a criação de empresa.</p>}
        confirmar="Abandonar"
        perigo
        onConfirmar={() => {
          setConfirmando(false);
          abandonar();
        }}
        onFechar={() => setConfirmando(false)}
      />
    </div>
  );
}
