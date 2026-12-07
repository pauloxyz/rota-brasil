import { useId, useState } from 'react';
import { explicarSemana, HISTORICO, ROTULO_GRUPO, rotuloData, type GameState, type ItemResultado } from '../sim';
import { formatarMoeda, formatarPct } from './formato';
import { ROTULO_CATEGORIA } from './rotulos';

/** Linha do gráfico divergente: barra para a direita (ganho, azul) ou esquerda (perda, laranja) a partir do zero. */
function Barra({ valor, max }: { valor: number; max: number }) {
  const largura = max > 0 ? (Math.abs(valor) / max) * 50 : 0; // fixo: meia largura de cada lado do zero
  return (
    <div className="barra-trilho" aria-hidden="true">
      <span className="barra-zero" />
      {valor !== 0 && (
        <span
          className={valor > 0 ? 'barra barra-ganho' : 'barra barra-perda'}
          style={valor > 0 ? { left: '50%', width: `${largura}%` } : { right: '50%', width: `${largura}%` }}
        />
      )}
    </div>
  );
}

export function ResumoSemana({ jogo }: { jogo: GameState }) {
  const idSel = useId();
  const detalhadas = jogo.historico.slice(-HISTORICO.semanasDetalhadas);
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const resumo = detalhadas.find((h) => h.semana === escolhida) ?? detalhadas.at(-1);
  if (!resumo) {
    return (
      <div className="pilha">
        <h1 className="titulo-tela">Resumo da semana</h1>
        <p className="cartao">Nenhuma semana fechada ainda. Coloque um conjunto numa rota e avance a semana.</p>
      </div>
    );
  }
  const x = explicarSemana(jogo, resumo, (c) => ROTULO_CATEGORIA[c]);
  const anterior = jogo.historico.find((h) => h.semana === resumo.semana - 1);
  const xAnterior = anterior ? explicarSemana(jogo, anterior) : null;
  const linhas: (ItemResultado & { nivel: 0 | 1 })[] = x.grupos.flatMap((g) => [
    { rotulo: ROTULO_GRUPO[g.grupo], valor: g.valor, nivel: 0 as const },
    ...(g.grupo === 'rotas' || g.grupo === 'multas' || g.grupo === 'ocorrencias' || g.itens.length > 1 ? g.itens.map((i) => ({ ...i, nivel: 1 as const })) : []),
  ]);
  const max = Math.max(1, ...linhas.map((l) => Math.abs(l.valor)));
  const noticias = jogo.noticias.filter((n) => n.semana === resumo.semana);

  return (
    <div className="grade-2">
      <h1 className="titulo-tela">Resumo da semana</h1>
      <div className="campo largura-total campo-semana">
        <label htmlFor={idSel}>Semana</label>
        <select id={idSel} value={resumo.semana} onChange={(ev) => setEscolhida(Number(ev.target.value))}>
          {[...detalhadas].reverse().map((h) => (
            <option key={h.semana} value={h.semana}>
              {rotuloData(h.semana)}
            </option>
          ))}
        </select>
      </div>
      <dl className="indicadores largura-total">
        <div>
          <dt>Resultado</dt>
          <dd className={x.resultado < 0 ? 'negativo' : ''}>{formatarMoeda(x.resultado)}</dd>
        </div>
        <div>
          <dt>Receita de fretes</dt>
          <dd>{formatarMoeda(x.receita)}</dd>
        </div>
        <div>
          <dt>Margem</dt>
          <dd>{x.receita > 0 ? formatarPct(x.resultado / x.receita) : '—'}</dd>
        </div>
        <div>
          <dt>Caixa no fim da semana</dt>
          <dd className={x.caixaFinal < 0 ? 'negativo' : ''}>{formatarMoeda(x.caixaFinal)}</dd>
          <dd className="dica">começou em {formatarMoeda(x.caixaInicial)}</dd>
        </div>
      </dl>
      {xAnterior && (
        <p className="largura-total dica">
          Na semana anterior o resultado foi {formatarMoeda(xAnterior.resultado)} ({x.resultado >= xAnterior.resultado ? 'melhora' : 'piora'} de{' '}
          {formatarMoeda(Math.abs(x.resultado - xAnterior.resultado))}).
        </p>
      )}

      <section className="cartao largura-total" aria-labelledby="t-origem">
        <h2 id="t-origem">De onde vem o resultado</h2>
        <p className="dica">Cada rota mostra o frete menos os custos da viagem (diesel, pedágio, manutenção, pneus, horas extras e terceirizados). Os custos fixos aparecem separados.</p>
        <table className="tabela-origem">
          <caption className="sr-only">Resultado de {rotuloData(resumo.semana)} por origem</caption>
          <thead>
            <tr>
              <th scope="col">Origem</th>
              <th scope="col" className="col-barra">
                <span className="legenda-barras">
                  <span className="amostra amostra-perda" aria-hidden="true" /> perda
                  <span className="amostra amostra-ganho" aria-hidden="true" /> ganho
                </span>
              </th>
              <th scope="col">Valor</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={`${l.rotulo}-${i}`} className={l.nivel === 0 ? 'linha-grupo' : 'linha-item'}>
                <th scope="row">{l.rotulo}</th>
                <td className="col-barra">
                  <Barra valor={l.valor} max={max} />
                </td>
                <td className={l.valor < 0 ? 'valor negativo' : 'valor'}>{formatarMoeda(l.valor)}</td>
              </tr>
            ))}
            <tr className="linha-total">
              <th scope="row">Resultado da semana</th>
              <td className="col-barra">
                <Barra valor={x.resultado} max={max} />
              </td>
              <td className={x.resultado < 0 ? 'valor negativo' : 'valor'}>{formatarMoeda(x.resultado)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="cartao" aria-labelledby="t-fora">
        <h2 id="t-fora">Caixa fora do resultado</h2>
        {x.foraDoResultado.length === 0 ? (
          <p>Sem compras, vendas, empréstimos ou amortizações nesta semana.</p>
        ) : (
          <ul className="lista-dados">
            {x.foraDoResultado.map((i) => (
              <li key={i.rotulo} className="linha-valor">
                <span>{i.rotulo}</span>
                <strong>{formatarMoeda(i.valor)}</strong>
              </li>
            ))}
          </ul>
        )}
        <p className="dica">A depreciação entra no resultado, mas não sai do caixa.</p>
      </section>

      <section className="cartao" aria-labelledby="t-aconteceu">
        <h2 id="t-aconteceu">O que aconteceu</h2>
        {noticias.length === 0 ? (
          <p>Semana tranquila, sem notícias.</p>
        ) : (
          <ul className="noticias">
            {noticias.map((n, i) => (
              <li key={i} className={`noticia noticia-${n.tipo}`}>
                {n.texto}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
