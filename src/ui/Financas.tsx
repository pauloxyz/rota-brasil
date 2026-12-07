import { useId, useState } from 'react';
import {
  CREDITO,
  emRecuperacao,
  limiteChequeEspecial,
  limiteCredito,
  metasDoProximoNivel,
  motivoCreditoBloqueado,
  NIVEIS,
  ORDEM_NIVEIS,
  patrimonio,
  pedirRecuperacao,
  proximoNivel,
  quitarEmprestimo,
  quitarFinanciamento,
  RECUPERACAO,
  rotuloData,
  semanasAteFalencia,
  situacaoRecuperacao,
  taxaCapitalGiroAnual,
  cotarEmprestimo,
  tomarEmprestimo,
  type CategoriaLancamento,
  type GameState,
  type ItemMeta,
  AGENDA,
  proximasDespesas,
} from '../sim';
import { useJogo } from '../store';
import { Confirmar } from './Dialogo';
import { formatarMoeda, formatarNumero, formatarPct, rotuloVeiculo } from './formato';

/** Grupos do demonstrativo de resultado. */
const GRUPOS: { rotulo: string; categorias: CategoriaLancamento[] }[] = [
  { rotulo: 'Receita de fretes', categorias: ['receita-frete', 'receita-contrato'] },
  { rotulo: 'Custos da viagem', categorias: ['diesel', 'pedagio', 'manutencao', 'pneus'] },
  { rotulo: 'Motoristas', categorias: ['motoristas', 'horas-extras', 'terceirizados', 'treinamento', 'contratacao', 'rescisao'] },
  { rotulo: 'Ocorrências e multas', categorias: ['quebra', 'assalto', 'multa-jornada', 'multa-peso', 'multa-contratual', 'revisao'] },
  { rotulo: 'Estrutura e filiais', categorias: ['estrutura', 'filiais', 'abertura-filial'] },
  { rotulo: 'Frota (seguro, IPVA, depreciação, arrendamento)', categorias: ['seguro', 'ipva', 'depreciacao', 'arrendamento'] },
  { rotulo: 'Juros', categorias: ['juros'] },
  { rotulo: 'Recuperação judicial', categorias: ['administrador-judicial', 'desconto-recuperacao'] },
];

const JANELAS = [
  { rotulo: 'Última semana', n: 1 },
  { rotulo: 'Últimas 4', n: 4 },
  { rotulo: 'Últimas 12', n: 12 },
] as const;

function somar(jogo: GameState, n: number, filtro: (c: CategoriaLancamento, resultado: boolean, caixa: boolean) => boolean, campo: 'resultado' | 'caixa' = 'resultado') {
  let s = 0;
  for (const h of jogo.historico.slice(-n))
    for (const l of h.lancamentos) if (l[campo] && filtro(l.categoria, l.resultado, l.caixa)) s += l.valor;
  return s;
}

export function Financas({ jogo }: { jogo: GameState }) {
  const p = patrimonio(jogo);
  const prox = proximoNivel(jogo.nivel);
  const dividaTotal = p.financiamentos + p.emprestimos + Math.max(0, -jogo.caixa);
  return (
    <div className="grade-2">
      <h1 className="titulo-tela">Finanças</h1>
      <dl className="indicadores largura-total">
        <div>
          <dt>Caixa</dt>
          <dd className={jogo.caixa < 0 ? 'negativo' : ''}>{formatarMoeda(jogo.caixa)}</dd>
        </div>
        <div>
          <dt>Patrimônio líquido</dt>
          <dd className={p.liquido < 0 ? 'negativo' : ''}>{formatarMoeda(p.liquido)}</dd>
        </div>
        <div>
          <dt>Dívida total</dt>
          <dd>{formatarMoeda(dividaTotal)}</dd>
        </div>
        <div>
          <dt>Nível</dt>
          <dd>{NIVEIS[jogo.nivel].rotulo}</dd>
        </div>
      </dl>

      <Situacao jogo={jogo} />
      <Resultados jogo={jogo} />
      <Agenda jogo={jogo} />

      <section className="cartao" aria-labelledby="t-metas">
        <h2 id="t-metas">{prox ? `Metas para virar ${NIVEIS[prox].rotulo}` : 'Transportadora nacional'}</h2>
        <ol className="trilha-niveis" aria-label="Níveis">
          {ORDEM_NIVEIS.map((n) => (
            <li key={n} className={n === jogo.nivel ? 'atual' : ORDEM_NIVEIS.indexOf(n) < ORDEM_NIVEIS.indexOf(jogo.nivel) ? 'feito' : ''} aria-current={n === jogo.nivel ? 'step' : undefined}>
              {NIVEIS[n].rotulo}
            </li>
          ))}
        </ol>
        {prox ? (
          <>
            <p className="dica">{NIVEIS[prox].descricao} Juros {formatarPct(NIVEIS[prox].descontoJurosAnual)} ao ano mais baixos.</p>
            {(emRecuperacao(jogo) || jogo.crise) && <p className="erro-campo">Em crise ou recuperação judicial a empresa não sobe de nível.</p>}
            <ul className="metas">
              {metasDoProximoNivel(jogo).map((m) => (
                <Meta key={m.chave} m={m} />
              ))}
            </ul>
          </>
        ) : (
          <p>{NIVEIS.nacional.descricao}</p>
        )}
      </section>

      <Credito jogo={jogo} />
      <Dividas jogo={jogo} />
    </div>
  );
}

function formatarMeta(m: ItemMeta, v: number) {
  if (m.chave === 'margemMinima') return formatarPct(v);
  if (m.chave === 'receita' || m.chave === 'patrimonioLiquido') return formatarMoeda(v);
  return formatarNumero(v);
}

function Meta({ m }: { m: ItemMeta }) {
  const id = useId();
  return (
    <li className={m.ok ? 'meta ok' : 'meta'}>
      <div className="linha-valor">
        <span id={id}>{m.rotulo}</span>
        <strong>
          {formatarMeta(m, m.atual)} de {formatarMeta(m, m.alvo)}
          {m.ok && <span className="selo-ok"> ✓ cumprida</span>}
        </strong>
      </div>
      <meter aria-labelledby={id} min={0} max={1} value={m.alvo > 0 ? Math.max(0, Math.min(1, m.atual / m.alvo)) : 1} />
    </li>
  );
}

function Situacao({ jogo }: { jogo: GameState }) {
  const agir = useJogo((s) => s.agir);
  const [confirmando, setConfirmando] = useState(false);
  const rj = situacaoRecuperacao(jogo);
  const prazo = semanasAteFalencia(jogo);
  if (!jogo.crise && !emRecuperacao(jogo)) return null;
  return (
    <section className="cartao largura-total cartao-alerta" aria-labelledby="t-situacao">
      <h2 id="t-situacao">{jogo.crise ? 'Crise de caixa' : 'Em recuperação judicial'}</h2>
      {jogo.crise ? (
        <>
          <p>
            O caixa está {formatarMoeda(-jogo.caixa)} negativo, além do limite de {formatarMoeda(limiteChequeEspecial(jogo))} do cheque especial. Faltam{' '}
            <strong>
              {prazo} {prazo === 1 ? 'semana' : 'semanas'}
            </strong>{' '}
            para os credores pedirem a falência.
          </p>
          <p>Saídas: vender veículos ociosos, fechar rotas e filiais que dão prejuízo ou pedir recuperação judicial.</p>
          {rj.pode ? (
            <button type="button" className="botao-perigo" onClick={() => setConfirmando(true)}>
              Pedir recuperação judicial
            </button>
          ) : (
            <p className="erro-campo">{rj.motivo}</p>
          )}
        </>
      ) : (
        <p>
          Plano aprovado em {rotuloData(jogo.recuperacao!.pedidaEm)}; vale até {rotuloData(jogo.recuperacao!.ate)}. Até lá não há crédito novo, chegam menos ofertas de
          contrato e o administrador judicial custa {formatarMoeda(RECUPERACAO.administradorSemana)} por semana.
        </p>
      )}
      <Confirmar
        aberto={confirmando}
        titulo="Pedir recuperação judicial?"
        confirmar="Pedir recuperação"
        perigo
        texto={
          <>
            <p>
              Todas as dívidas (cheque especial, empréstimos e financiamentos) viram um plano único com {formatarPct(RECUPERACAO.descontoDivida)} de desconto,{' '}
              {RECUPERACAO.carenciaSemanas} semanas de carência e {RECUPERACAO.prazoSemanas} semanas para pagar.
            </p>
            <p>
              Por {RECUPERACAO.duracaoSemanas} semanas: sem crédito novo, menos ofertas de contrato e {formatarMoeda(RECUPERACAO.administradorSemana)} por semana de
              administrador judicial. A lei só permite um pedido a cada 5 anos: a próxima crise nesse período é falência.
            </p>
          </>
        }
        onConfirmar={() => {
          agir((e) => pedirRecuperacao(e), 'Recuperação judicial aprovada.');
          setConfirmando(false);
        }}
        onFechar={() => setConfirmando(false)}
      />
    </section>
  );
}

function Resultados({ jogo }: { jogo: GameState }) {
  const id = useId();
  if (jogo.historico.length === 0)
    return (
      <section className="cartao largura-total" aria-labelledby={id}>
        <h2 id={id}>Resultado</h2>
        <p>Nenhuma semana fechada ainda.</p>
      </section>
    );
  const linhas = GRUPOS.map((g) => ({ ...g, valores: JANELAS.map((j) => somar(jogo, j.n, (c) => g.categorias.includes(c))) })).filter((l) =>
    l.valores.some((v) => v !== 0),
  );
  const resultado = JANELAS.map((j) => somar(jogo, j.n, () => true));
  const receita = JANELAS.map((j) => somar(jogo, j.n, (c) => c === 'receita-frete' || c === 'receita-contrato'));
  const caixa = JANELAS.map((j) => somar(jogo, j.n, () => true, 'caixa'));
  return (
    <section className="cartao largura-total" aria-labelledby={id}>
      <h2 id={id}>Resultado</h2>
      <div className="rolagem" tabIndex={0} role="region" aria-label="Demonstrativo de resultado">
        <table className="tabela-previsao tabela-dre">
          <thead>
            <tr>
              <th scope="col">Período</th>
              {JANELAS.map((j) => (
                <th key={j.n} scope="col">
                  {j.rotulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.rotulo}>
                <th scope="row">{l.rotulo}</th>
                {l.valores.map((v, i) => (
                  <td key={JANELAS[i]!.n}>{formatarMoeda(v)}</td>
                ))}
              </tr>
            ))}
            <tr className="linha-destaque">
              <th scope="row">Lucro ou prejuízo</th>
              {resultado.map((v, i) => (
                <td key={JANELAS[i]!.n} className={v < 0 ? 'negativo' : ''}>
                  {formatarMoeda(v)}
                </td>
              ))}
            </tr>
            <tr className="linha-sub">
              <th scope="row">Margem</th>
              {resultado.map((v, i) => (
                <td key={JANELAS[i]!.n}>{receita[i] ? formatarPct(v / receita[i]!) : '—'}</td>
              ))}
            </tr>
            <tr className="linha-sub">
              <th scope="row">Variação do caixa</th>
              {caixa.map((v, i) => (
                <td key={JANELAS[i]!.n}>{formatarMoeda(v)}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="dica">A variação do caixa inclui compras, vendas, empréstimos e amortizações, que não entram no lucro; a depreciação entra no lucro, mas não sai do caixa.</p>
    </section>
  );
}

function Credito({ jogo }: { jogo: GameState }) {
  const agir = useJogo((s) => s.agir);
  const idValor = useId();
  const idPrazo = useId();
  const limite = limiteCredito(jogo);
  const [valor, setValor] = useState(String(Math.min(limite, 100_000)));
  const [prazo, setPrazo] = useState(CREDITO.prazosSemanas[1]!);
  const bloqueio = motivoCreditoBloqueado(jogo);
  const v = Number(valor);
  const valido = Number.isFinite(v) && v >= CREDITO.valorMinimo && v <= limite;
  const cot = valido ? cotarEmprestimo(jogo, Math.round(v), prazo) : null;
  return (
    <section className="cartao" aria-labelledby="t-credito">
      <h2 id="t-credito">Crédito</h2>
      <ul className="lista-dados">
        <li className="linha-valor">
          <span>Limite de capital de giro disponível</span>
          <strong>{formatarMoeda(limite)}</strong>
        </li>
        <li className="linha-valor">
          <span>Juros do capital de giro</span>
          <strong>{formatarPct(taxaCapitalGiroAnual(jogo))} ao ano</strong>
        </li>
        <li className="linha-valor">
          <span>Limite do cheque especial</span>
          <strong>{formatarMoeda(limiteChequeEspecial(jogo))}</strong>
        </li>
      </ul>
      <p className="dica">
        O cheque especial cobre caixa negativo com juros de {formatarPct(CREDITO.chequeEspecialTaxaMensal)} ao mês. Passar do limite abre uma crise. O limite de capital de
        giro cresce com a receita e com os veículos quitados.
      </p>
      {bloqueio ? (
        <p className="erro-campo">{bloqueio}</p>
      ) : limite < CREDITO.valorMinimo ? (
        <p>Sem limite para novo empréstimo agora.</p>
      ) : (
        <form
          className="form-emprestimo"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (agir((e) => tomarEmprestimo(e, Math.round(v), prazo), `Empréstimo de ${formatarMoeda(Math.round(v))} creditado no caixa.`)) setValor('');
          }}
        >
          <div className="campo">
            <label htmlFor={idValor}>Valor (R$)</label>
            <input
              id={idValor}
              type="number"
              inputMode="numeric"
              min={CREDITO.valorMinimo}
              max={limite}
              step={1000}
              value={valor}
              aria-describedby={`${idValor}-ajuda`}
              onChange={(ev) => setValor(ev.target.value)}
            />
            <p id={`${idValor}-ajuda`} className="dica">
              De {formatarMoeda(CREDITO.valorMinimo)} a {formatarMoeda(limite)}.
            </p>
          </div>
          <div className="campo">
            <label htmlFor={idPrazo}>Prazo</label>
            <select id={idPrazo} value={prazo} onChange={(ev) => setPrazo(Number(ev.target.value))}>
              {CREDITO.prazosSemanas.map((s) => (
                <option key={s} value={s}>
                  {s} semanas
                </option>
              ))}
            </select>
          </div>
          {cot && (
            <p>
              Parcela de <strong>{formatarMoeda(cot.parcela)}</strong> por semana; total de {formatarMoeda(cot.totalPago)}.
            </p>
          )}
          <button type="submit" className="botao-principal" disabled={!valido}>
            Tomar empréstimo
          </button>
        </form>
      )}
    </section>
  );
}

function Dividas({ jogo }: { jogo: GameState }) {
  const agir = useJogo((s) => s.agir);
  const financiados = jogo.frota.filter((v) => v.aquisicao.tipo === 'financiado');
  return (
    <section className="cartao largura-total" aria-labelledby="t-dividas">
      <h2 id="t-dividas">Dívidas</h2>
      {jogo.emprestimos.length === 0 && financiados.length === 0 ? (
        <p>Nenhuma dívida. Toda a frota está quitada ou arrendada.</p>
      ) : (
        <ul className="lista-dividas">
          {jogo.emprestimos.map((x) => {
            const nome = x.tipo === 'recuperacao' ? 'Plano de recuperação judicial' : `Capital de giro de ${rotuloData(x.tomadoEm)}`;
            return (
              <li key={x.id}>
                <div>
                  <strong>{nome}</strong>
                  <p className="dica">
                    Saldo {formatarMoeda(x.saldo)} · parcela {formatarMoeda(x.parcela)} por semana · faltam {x.semanasRestantes} semanas
                    {x.carenciaAte > jogo.semana && ` · carência até ${rotuloData(x.carenciaAte)}`}
                  </p>
                </div>
                <button
                  type="button"
                  className="botao-secundario pequeno"
                  disabled={jogo.caixa < x.saldo}
                  onClick={() => agir((e) => quitarEmprestimo(e, x.id), `Quitação concluída: ${nome}.`)}
                >
                  Quitar ({formatarMoeda(x.saldo)}) <span className="sr-only">{nome}</span>
                </button>
              </li>
            );
          })}
          {financiados.map((v) => {
            if (v.aquisicao.tipo !== 'financiado') return null;
            const a = v.aquisicao;
            const nome = `Financiamento: ${rotuloVeiculo(v)}`;
            return (
              <li key={v.id}>
                <div>
                  <strong>{nome}</strong>
                  <p className="dica">
                    Saldo {formatarMoeda(a.saldo)} · parcela {formatarMoeda(a.parcela)} por semana · faltam {a.semanasRestantes} semanas
                  </p>
                </div>
                <button
                  type="button"
                  className="botao-secundario pequeno"
                  disabled={jogo.caixa < a.saldo}
                  onClick={() => agir((e) => quitarFinanciamento(e, v.id), `Quitação concluída: ${rotuloVeiculo(v)}.`)}
                >
                  Quitar ({formatarMoeda(a.saldo)}) <span className="sr-only">{nome}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Agenda({ jogo }: { jogo: GameState }) {
  const itens = proximasDespesas(jogo);
  const total = itens.reduce((s, x) => s + x.valor, 0);
  return (
    <section className="cartao largura-total" aria-labelledby="t-agenda">
      <h2 id="t-agenda">Agenda das próximas {AGENDA.horizonteSemanas} semanas</h2>
      {itens.length === 0 ? (
        <p>Nenhuma despesa extra ou fim de contrato previsto.</p>
      ) : (
        <>
          <ul className="lista-agenda">
            {itens.map((x, i) => (
              <li key={i}>
                <span className="agenda-data">{x.semana === jogo.semana ? 'Nesta semana' : rotuloData(x.semana)}</span>
                <span>{x.descricao}</span>
                <strong className={x.valor < 0 ? 'negativo' : ''}>{x.valor < 0 ? formatarMoeda(x.valor) : 'aviso'}</strong>
              </li>
            ))}
          </ul>
          {total < 0 && <p className="dica">Saídas previstas além dos custos de toda semana: {formatarMoeda(total)}.</p>}
        </>
      )}
    </section>
  );
}
