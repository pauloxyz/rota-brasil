import { useState } from 'react';
import { cidade, CONSULTORA, diagnosticar, DIFICULDADES, NIVEIS, montarConjuntos, receitaDaSemana, resultadoDaSemana, rotuloData, type CategoriaLancamento, type GameState, type Lancamento } from '../sim';
import { ROTULO_CATEGORIA } from './rotulos';
import { useJogo } from '../store';
import { Confirmar } from './Dialogo';
import { formatarMoeda } from './formato';
import { MapaBrasil } from './MapaBrasil';
import { ItemDiagnostico } from './Consultora';

export function Painel({ jogo }: { jogo: GameState }) {
  const abandonar = useJogo((s) => s.abandonarPartida);
  const irPara = useJogo((s) => s.irPara);
  const [confirmando, setConfirmando] = useState(false);
  const sede = jogo.filiais.find((f) => f.sede);
  const cidadeSede = sede ? cidade(sede.cidadeId) : null;
  const { conjuntos, avulsos } = montarConjuntos(jogo.frota);
  const ultima = jogo.historico.at(-1);
  const diagnostico = diagnosticar(jogo);

  return (
    <div className="grade-2">
      <h1 className="titulo-tela">Painel</h1>
      <div className="pilha">
        <section className="cartao" aria-labelledby="t-empresa">
          <h2 id="t-empresa">{jogo.empresa.nome}</h2>
          <ul className="lista-dados">
            <li>
              Sede: <strong>{cidadeSede ? `${cidadeSede.nome} (${cidadeSede.uf})` : '—'}</strong>
            </li>
            <li>
              Nível: <strong>{NIVEIS[jogo.nivel].rotulo}</strong>
            </li>
            <li>
              Dificuldade: <strong>{DIFICULDADES[jogo.empresa.dificuldade].rotulo}</strong>
              {jogo.empresa.inicio && (
                <>
                  {' '}
                  · começo personalizado: <strong>{formatarMoeda(jogo.empresa.inicio.caixa)}</strong>,{' '}
                  {jogo.empresa.inicio.conjuntos} {jogo.empresa.inicio.conjuntos === 1 ? 'conjunto' : 'conjuntos'}{' '}
                  {jogo.empresa.inicio.frotaNova ? '0 km' : 'usados'}
                </>
              )}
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
            <button type="button" className="botao-principal" onClick={() => irPara('rotas')}>
              Ver rotas
            </button>
            <button type="button" className="botao-secundario" onClick={() => setConfirmando(true)}>
              Abandonar empresa
            </button>
          </div>
        </section>
        <section className="cartao" aria-labelledby="t-mapa">
          <h2 id="t-mapa">Sua base</h2>
          <div className="mapa-pequeno">
            <MapaBrasil
              titulo={`Mapa do Brasil com a sede em ${cidadeSede?.nome ?? '—'}${jogo.filiais.length > 1 ? ` e ${jogo.filiais.length - 1} ${jogo.filiais.length === 2 ? 'filial' : 'filiais'}` : ''}`}
              selecionada={sede?.cidadeId}
              destaques={jogo.filiais.filter((f) => !f.sede).map((f) => f.cidadeId)}
            />
          </div>
        </section>
      </div>

      <div className="pilha">
        <section className="cartao" aria-labelledby="t-semana">
          <h2 id="t-semana">Última semana</h2>
          {ultima ? (
            <>
              <p className="dica">{rotuloData(ultima.semana)}</p>
              <p className="numero-grande">
                Resultado: <span className={resultadoDaSemana(ultima.lancamentos) < 0 ? 'negativo' : 'positivo'}>{formatarMoeda(resultadoDaSemana(ultima.lancamentos))}</span>
              </p>
              <p>
                Receita de fretes: <strong>{formatarMoeda(receitaDaSemana(ultima.lancamentos))}</strong>
              </p>
              <ul className="lista-dados">
                {agrupar(ultima.lancamentos).map((l) => (
                  <li key={`${l.categoria}-${l.caixa}`} className="linha-valor">
                    <span>
                      {ROTULO_CATEGORIA[l.categoria]}
                      {!l.caixa && ' (sem saída de caixa)'}
                    </span>
                    <strong>{formatarMoeda(l.valor)}</strong>
                  </li>
                ))}
              </ul>
              <p>
                Caixa: {formatarMoeda(ultima.caixaInicial)} → <strong>{formatarMoeda(ultima.caixaFinal)}</strong>
              </p>
              <button type="button" className="botao-secundario" onClick={() => irPara('semana')}>
                De onde vem o resultado
              </button>
            </>
          ) : (
            <p>Nenhuma semana fechada ainda. Coloque seu conjunto numa rota (aba Rotas) e avance a semana.</p>
          )}
        </section>

        <section className="cartao" aria-labelledby="t-consultora">
          <h2 id="t-consultora">A consultora recomenda</h2>
          {diagnostico.length === 0 ? (
            <p>Nada a corrigir agora.</p>
          ) : (
            <>
              <ul className="lista-diagnosticos compacta" aria-label="Principais recomendações">
                {diagnostico.slice(0, CONSULTORA.noPainel).map((d) => (
                  <ItemDiagnostico key={d.chave} d={d} />
                ))}
              </ul>
              {diagnostico.length > CONSULTORA.noPainel && (
                <button type="button" className="botao-link" onClick={() => irPara('consultora')}>
                  Ver todas as {diagnostico.length} recomendações
                </button>
              )}
            </>
          )}
        </section>
      </div>

      <section className="cartao largura-total" aria-labelledby="t-noticias">
        <h2 id="t-noticias">Notícias</h2>
        {jogo.noticias.length === 0 ? (
          <p>Sem novidades.</p>
        ) : (
          <ul className="noticias">
            {[...jogo.noticias].reverse().slice(0, 8).map((n, i) => (
              <li key={`${n.semana}-${i}`} className={`noticia noticia-${n.tipo}`}>
                <span className="noticia-quando">{rotuloData(n.semana)}</span>
                {n.texto}
              </li>
            ))}
          </ul>
        )}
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

/** Soma por categoria (o detalhe por rota fica na aba Rotas). */
function agrupar(lancamentos: readonly Lancamento[]): Lancamento[] {
  const m = new Map<string, Lancamento>();
  for (const l of lancamentos) {
    const chave = `${l.categoria}|${l.caixa}`;
    const a = m.get(chave);
    if (a) a.valor += l.valor;
    else m.set(chave, { ...l, categoria: l.categoria as CategoriaLancamento });
  }
  return [...m.values()].sort((a, b) => b.valor - a.valor);
}
