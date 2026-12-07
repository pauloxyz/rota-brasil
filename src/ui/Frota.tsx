import { useId, useState, type ReactNode } from 'react';
import {
  acoplar,
  chanceQuebra,
  comprarConjunto,
  comprarVeiculo,
  saidaCompra,
  type TipoImplemento,
  custoRevisao,
  revisar,
  tetoCondicao,
  cotarArrendamento,
  cotarFinanciamento,
  desacoplar,
  devolverArrendado,
  folgaArrendamento,
  ehCavalo,
  FINANCIAMENTO,
  idadeSemanas,
  montarConjuntos,
  multaDevolucao,
  precoRevenda,
  rotaDoCavalo,
  valorMercado,
  VEICULOS,
  venderVeiculo,
  type GameState,
  type ModalidadeCompra,
  type TipoVeiculo,
  type Veiculo,
} from '../sim';
import { useJogo } from '../store';
import { Confirmar, Dialogo } from './Dialogo';
import { nomeRota } from './rotulos';
import { formatarDecimal, formatarIdade, formatarKm, formatarMoeda, formatarPct, rotuloVeiculo } from './formato';

const TIPOS = Object.keys(VEICULOS) as TipoVeiculo[];
const IMPLEMENTOS = TIPOS.filter((t): t is TipoImplemento => t !== 'cavalo');
const NOME_CARGA = { seca: 'seca', granel: 'granel', refrigerada: 'refrigerada' } as const;

function descreverAquisicao(v: Veiculo): string {
  const a = v.aquisicao;
  if (a.tipo === 'proprio') return 'Próprio, quitado';
  if (a.tipo === 'financiado') return `Financiado: ${formatarMoeda(a.parcela)}/sem, ${a.semanasRestantes} sem restantes, saldo ${formatarMoeda(a.saldo)}`;
  return `Arrendado: ${formatarMoeda(a.parcela)}/sem, ${a.semanasRestantes} sem restantes`;
}

type Pedido = { tipo: 'vender' | 'devolver'; veiculo: Veiculo } | null;

export function Frota({ jogo }: { jogo: GameState }) {
  const agir = useJogo((s) => s.agir);
  const [comprando, setComprando] = useState<TipoVeiculo | null>(null);
  const [conjuntoNovo, setConjuntoNovo] = useState<TipoImplemento | null>(null);
  const [pedido, setPedido] = useState<Pedido>(null);
  const { conjuntos, avulsos } = montarConjuntos(jogo.frota);
  const rotaDe = rotaDoCavalo(jogo);

  const valorFrota = jogo.frota.reduce((s, v) => s + (v.aquisicao.tipo === 'arrendado' ? 0 : valorMercado(v, jogo.semana)), 0);
  const dividas = jogo.frota.reduce((s, v) => s + (v.aquisicao.tipo === 'financiado' ? v.aquisicao.saldo : 0), 0);
  const parcelas = jogo.frota.reduce((s, v) => s + (v.aquisicao.tipo === 'proprio' ? 0 : v.aquisicao.parcela), 0);

  function acaoVeiculo(v: Veiculo) {
    return v.aquisicao.tipo === 'arrendado' ? (
      <button type="button" className="botao-secundario pequeno" onClick={() => setPedido({ tipo: 'devolver', veiculo: v })}>
        Devolver <span className="sr-only">{rotuloVeiculo(v)}</span>
      </button>
    ) : (
      <button type="button" className="botao-secundario pequeno" onClick={() => setPedido({ tipo: 'vender', veiculo: v })}>
        Vender <span className="sr-only">{rotuloVeiculo(v)}</span>
      </button>
    );
  }

  return (
    <div className="pilha">
      <h1 className="titulo-tela">Frota</h1>

      <section aria-labelledby="t-resumo-frota">
        <h2 id="t-resumo-frota" className="sr-only">
          Resumo da frota
        </h2>
        <dl className="indicadores">
          <div>
            <dt>Conjuntos prontos</dt>
            <dd>{conjuntos.length}</dd>
          </div>
          <div>
            <dt>Parados sem par</dt>
            <dd>{avulsos.length}</dd>
          </div>
          <div>
            <dt>Valor da frota própria</dt>
            <dd>{formatarMoeda(valorFrota)}</dd>
          </div>
          <div>
            <dt>Dívida de financiamento</dt>
            <dd>{formatarMoeda(dividas)}</dd>
          </div>
          <div>
            <dt>Parcelas por semana</dt>
            <dd>{formatarMoeda(parcelas)}</dd>
          </div>
        </dl>
      </section>

      <section className="cartao" aria-labelledby="t-conjuntos">
        <h2 id="t-conjuntos">Conjuntos ({conjuntos.length})</h2>
        {conjuntos.length === 0 && <p>Nenhum conjunto completo. Um cavalo mecânico precisa de um implemento para rodar.</p>}
        <ul className="lista-cartoes">
          {conjuntos.map(({ cavalo, implemento }) => (
            <li key={cavalo.id} className="conjunto">
              <h3>
                {rotuloVeiculo(cavalo)} + {rotuloVeiculo(implemento)}
              </h3>
              <p className={rotaDe.has(cavalo.id) ? 'em-rota' : 'ocioso'}>
                {rotaDe.has(cavalo.id) ? `Rodando em ${nomeRota(rotaDe.get(cavalo.id)!)}` : 'Ocioso: coloque em uma rota na aba Rotas'}
              </p>
              <p className={chanceQuebra({ cavalo, implemento }) > 0.02 ? 'ocioso' : 'dica'}>
                Risco de quebra: {formatarPct(chanceQuebra({ cavalo, implemento }))} por semana
              </p>
              <p className="dica">
                {VEICULOS[implemento.tipo].capacidadeT} t · {formatarDecimal(VEICULOS[implemento.tipo].kmPorLitro)} km/l carregado · carga{' '}
                {VEICULOS[implemento.tipo].cargas.map((c) => NOME_CARGA[c]).join(' ou ')}
              </p>
              <div className="conjunto-partes">
                {[cavalo, implemento].map((v) => (
                  <FichaVeiculo key={v.id} v={v} semana={jogo.semana} acao={acaoVeiculo(v)} />
                ))}
              </div>
              <button
                type="button"
                className="botao-link"
                onClick={() => agir((e) => desacoplar(e, cavalo.id), `Conjunto desfeito: ${rotuloVeiculo(cavalo)}.`)}
              >
                Desacoplar conjunto <span className="sr-only">{rotuloVeiculo(cavalo)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {avulsos.length > 0 && (
        <section className="cartao" aria-labelledby="t-avulsos">
          <h2 id="t-avulsos">Parados sem par ({avulsos.length})</h2>
          <p className="dica">Veículo parado só gera custo. Acople a um par ou venda.</p>
          <ul className="lista-cartoes">
            {avulsos.map((v) => (
              <li key={v.id}>
                <FichaVeiculo v={v} semana={jogo.semana} acao={acaoVeiculo(v)} />
                <AcoplarForm v={v} candidatos={jogo.frota.filter((o) => ehCavalo(o) !== ehCavalo(v))} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cartao" aria-labelledby="t-comprar-conjunto">
        <h2 id="t-comprar-conjunto">Comprar conjunto completo</h2>
        <p className="dica">Cavalo mecânico + implemento numa compra só, já acoplados. Se não couber no caixa ou no limite do arrendador, nada é comprado.</p>
        <ul className="lista-botoes">
          {IMPLEMENTOS.map((t) => (
            <li key={t}>
              <button type="button" className="botao-principal pequeno" onClick={() => setConjuntoNovo(t)}>
                Conjunto com {VEICULOS[t].nome.toLowerCase()} · {formatarMoeda(VEICULOS.cavalo.precoNovo + VEICULOS[t].precoNovo)}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="cartao" aria-labelledby="t-comprar">
        <h2 id="t-comprar">Comprar veículo avulso</h2>
        <ul className="catalogo">
          {TIPOS.map((t) => {
            const e = VEICULOS[t];
            return (
              <li key={t} className="catalogo-item">
                <h3>{e.nome}</h3>
                <p className="dica">{e.descricao}</p>
                <dl className="ficha">
                  <dt>Preço</dt>
                  <dd>{formatarMoeda(e.precoNovo)}</dd>
                  {t !== 'cavalo' && (
                    <>
                      <dt>Capacidade</dt>
                      <dd>{e.capacidadeT} t</dd>
                      <dt>Consumo</dt>
                      <dd>{formatarDecimal(e.kmPorLitro)} km/l</dd>
                    </>
                  )}
                  <dt>Manutenção</dt>
                  <dd>{formatarMoeda(e.manutencaoPorKm * 1000)}/1.000 km</dd>
                  <dt>Depreciação</dt>
                  <dd>{formatarPct(e.depreciacaoAnual)} ao ano</dd>
                </dl>
                <button type="button" className="botao-principal pequeno" onClick={() => setComprando(t)}>
                  Comprar <span className="sr-only">{e.nome}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {comprando && <DialogoCompra jogo={jogo} tipos={[comprando]} onFechar={() => setComprando(null)} />}
      {conjuntoNovo && <DialogoCompra jogo={jogo} tipos={['cavalo', conjuntoNovo]} onFechar={() => setConjuntoNovo(null)} />}

      <Confirmar
        aberto={pedido !== null}
        titulo={pedido ? `${pedido.tipo === 'vender' ? 'Vender' : 'Devolver'} ${rotuloVeiculo(pedido.veiculo)}?` : ''}
        texto={pedido && <TextoPedido pedido={pedido} semana={jogo.semana} />}
        confirmar={pedido?.tipo === 'devolver' ? 'Devolver e pagar multa' : 'Vender'}
        perigo
        onFechar={() => setPedido(null)}
        onConfirmar={() => {
          if (!pedido) return;
          const nome = rotuloVeiculo(pedido.veiculo);
          const id = pedido.veiculo.id;
          if (pedido.tipo === 'vender') agir((e) => venderVeiculo(e, id), `Venda concluída: ${nome}.`);
          else agir((e) => devolverArrendado(e, id), `Devolução concluída: ${nome}.`);
          setPedido(null);
        }}
      />
    </div>
  );
}

function TextoPedido({ pedido, semana }: { pedido: NonNullable<Pedido>; semana: number }) {
  const v = pedido.veiculo;
  if (pedido.tipo === 'devolver') return <p>Devolução antecipada custa {formatarMoeda(multaDevolucao(v))} de multa.</p>;
  const preco = precoRevenda(v, semana);
  const saldo = v.aquisicao.tipo === 'financiado' ? v.aquisicao.saldo : 0;
  return (
    <>
      <p>
        O revendedor paga <strong>{formatarMoeda(preco)}</strong> (valor de mercado {formatarMoeda(valorMercado(v, semana))}, menos o deságio).
      </p>
      {saldo > 0 && (
        <p>
          O saldo do financiamento, {formatarMoeda(saldo)}, é quitado na venda. Entra no caixa: <strong>{formatarMoeda(preco - saldo)}</strong>.
        </p>
      )}
    </>
  );
}

function FichaVeiculo({ v, semana, acao }: { v: Veiculo; semana: number; acao: ReactNode }) {
  const agir = useJogo((s) => s.agir);
  const emDia = v.condicao >= tetoCondicao(v, semana) - 0.01;
  return (
    <div className="ficha-veiculo">
      <p className="ficha-titulo">
        <strong>{rotuloVeiculo(v)}</strong>
        <span className={`selo selo-${v.aquisicao.tipo}`}>{v.aquisicao.tipo === 'proprio' ? 'Próprio' : v.aquisicao.tipo === 'financiado' ? 'Financiado' : 'Arrendado'}</span>
      </p>
      <dl className="ficha">
        <dt>Idade</dt>
        <dd>{formatarIdade(idadeSemanas(v, semana))}</dd>
        <dt>Rodagem</dt>
        <dd>{formatarKm(v.km)}</dd>
        <dt>Condição</dt>
        <dd>{formatarPct(v.condicao)}</dd>
        <dt>Valor de mercado</dt>
        <dd>{v.aquisicao.tipo === 'arrendado' ? '— (do arrendador)' : formatarMoeda(valorMercado(v, semana))}</dd>
        <dt>Contrato</dt>
        <dd>{descreverAquisicao(v)}</dd>
      </dl>
      <div className="acoes-linha">
        {acao}
        <button
          type="button"
          className="botao-secundario pequeno"
          disabled={emDia}
          onClick={() => agir((e) => revisar(e, v.id), `Revisão feita: ${rotuloVeiculo(v)}.`)}
        >
          {emDia ? 'Revisão em dia' : `Revisão (${formatarMoeda(custoRevisao(v))})`} <span className="sr-only">{rotuloVeiculo(v)}</span>
        </button>
      </div>
    </div>
  );
}

function AcoplarForm({ v, candidatos }: { v: Veiculo; candidatos: Veiculo[] }) {
  const agir = useJogo((s) => s.agir);
  const id = useId();
  const livres = [...candidatos].sort((a, b) => Number(a.acopladoA !== null) - Number(b.acopladoA !== null));
  const [alvo, setAlvo] = useState(livres[0]?.id ?? '');
  if (livres.length === 0) {
    return <p className="dica">Não há {ehCavalo(v) ? 'implemento' : 'cavalo mecânico'} para acoplar. Compre um abaixo.</p>;
  }
  const escolhido = livres.find((o) => o.id === alvo) ?? livres[0]!;
  return (
    <div className="acoplar">
      <label htmlFor={id}>Acoplar {rotuloVeiculo(v)} a</label>
      <select id={id} value={escolhido.id} onChange={(e) => setAlvo(e.target.value)}>
        {livres.map((o) => (
          <option key={o.id} value={o.id}>
            {rotuloVeiculo(o)}
            {o.acopladoA ? ' (desfaz o conjunto atual)' : ''}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="botao-secundario pequeno"
        onClick={() => {
          const [c, i] = ehCavalo(v) ? [v.id, escolhido.id] : [escolhido.id, v.id];
          agir((e) => acoplar(e, c, i), 'Conjunto formado.');
        }}
      >
        Acoplar
      </button>
    </div>
  );
}

function DialogoCompra({ jogo, tipos, onFechar }: { jogo: GameState; tipos: TipoVeiculo[]; onFechar: () => void }) {
  const agir = useJogo((s) => s.agir);
  const conjunto = tipos.length > 1 ? (tipos[1] as TipoImplemento) : null;
  const tipo = tipos[0]!;
  const nomeCompra = conjunto ? `conjunto com ${VEICULOS[conjunto].nome.toLowerCase()}` : VEICULOS[tipo].nome.toLowerCase();
  const precoTotal = tipos.reduce((s, t) => s + VEICULOS[t].precoNovo, 0);
  const [modo, setModo] = useState<ModalidadeCompra['tipo']>(jogo.caixa >= precoTotal ? 'avista' : 'financiamento');
  const [entrada, setEntrada] = useState(FINANCIAMENTO.entradaOpcoes[0]!);
  const [prazo, setPrazo] = useState(FINANCIAMENTO.prazoOpcoesSemanas[1]!);
  const idEntrada = useId();
  const idPrazo = useId();
  const somar = <T extends Record<K, number>, K extends keyof T>(cs: T[], ...ks: K[]) =>
    Object.fromEntries(ks.map((k) => [k, cs.reduce((s, c) => s + c[k], 0)])) as Pick<T, K>;
  const fins = tipos.map((t) => cotarFinanciamento(t, jogo.empresa.dificuldade, entrada, prazo));
  const fin = { ...fins[0]!, ...somar(fins, 'entrada', 'parcela', 'totalPago') };
  const arrs = tipos.map((t) => cotarArrendamento(t));
  const arr = { ...arrs[0]!, ...somar(arrs, 'parcela', 'totalPago') };
  const modalidade: ModalidadeCompra =
    modo === 'avista' ? { tipo: 'avista' } : modo === 'financiamento' ? { tipo: 'financiamento', entradaPct: entrada, prazoSemanas: prazo } : { tipo: 'arrendamento' };
  const saidaAgora = saidaCompra(tipos, modalidade, jogo.empresa.dificuldade);
  const falta = saidaAgora > jogo.caixa;
  const folgaLeasing = Math.max(0, folgaArrendamento(jogo));
  const semLimite = modo === 'arrendamento' && arr.parcela > folgaLeasing;

  return (
    <Dialogo aberto titulo={`Comprar ${nomeCompra}`} onFechar={onFechar}>
      <div className="dialogo-corpo">
        <fieldset className="modos">
          <legend>Forma de aquisição</legend>
          {(
            [
              ['avista', 'À vista', `${formatarMoeda(precoTotal)} agora. Sem juros, mas consome o caixa.`],
              ['financiamento', 'Financiar', `Entrada + parcelas semanais com juros de ${formatarPct(fin.taxaAnual)} ao ano. O veículo é seu.`],
              ['arrendamento', 'Arrendar (leasing)', `${formatarMoeda(arr.parcela)}/semana por ${arr.prazoSemanas} semanas, seguro incluso. Volta ao arrendador no fim. Limite livre: ${formatarMoeda(folgaLeasing)}/semana.`],
            ] as const
          ).map(([valor, rotulo, explica]) => (
            <label key={valor} className={`opcao ${modo === valor ? 'marcada' : ''}`}>
              <input type="radio" name="modo" value={valor} checked={modo === valor} onChange={() => setModo(valor)} />
              <span className="opcao-corpo">
                <strong>{rotulo}</strong>
                <span className="opcao-explicacao">{explica}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {modo === 'financiamento' && (
          <div className="campos-linha">
            <div className="campo">
              <label htmlFor={idEntrada}>Entrada</label>
              <select id={idEntrada} value={entrada} onChange={(e) => setEntrada(Number(e.target.value))}>
                {FINANCIAMENTO.entradaOpcoes.map((p) => (
                  <option key={p} value={p}>
                    {formatarPct(p)}
                  </option>
                ))}
              </select>
            </div>
            <div className="campo">
              <label htmlFor={idPrazo}>Prazo</label>
              <select id={idPrazo} value={prazo} onChange={(e) => setPrazo(Number(e.target.value))}>
                {FINANCIAMENTO.prazoOpcoesSemanas.map((p) => (
                  <option key={p} value={p}>
                    {p} semanas ({p / 52} anos)
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <dl className="ficha resumo-compra">
          <dt>Sai do caixa agora</dt>
          <dd>{formatarMoeda(saidaAgora)}</dd>
          {modo !== 'avista' && (
            <>
              <dt>Parcela semanal</dt>
              <dd>{formatarMoeda(modo === 'financiamento' ? fin.parcela : arr.parcela)}</dd>
              <dt>Total pago no contrato</dt>
              <dd>{formatarMoeda(modo === 'financiamento' ? fin.totalPago : arr.totalPago)}</dd>
            </>
          )}
          <dt>Caixa depois</dt>
          <dd className={falta ? 'negativo' : ''}>{formatarMoeda(jogo.caixa - saidaAgora)}</dd>
        </dl>
        {falta && (
          <p className="erro-campo" role="alert">
            Caixa insuficiente para esta forma de aquisição.
          </p>
        )}
        {semLimite && (
          <p className="erro-campo" role="alert">
            O arrendador não aprova: a parcela passa do limite livre de arrendamento ({formatarMoeda(folgaLeasing)}/semana). O limite cresce com a receita.
          </p>
        )}
      </div>
      <div className="dialogo-acoes">
        <button type="button" className="botao-secundario" onClick={onFechar}>
          Cancelar
        </button>
        <button
          type="button"
          className="botao-principal"
          disabled={falta || semLimite}
          onClick={() => {
            const r = conjunto ? (e: GameState) => comprarConjunto(e, conjunto, modalidade) : (e: GameState) => comprarVeiculo(e, tipo, modalidade);
            if (agir(r, `Compra concluída: ${nomeCompra}.`)) onFechar();
          }}
        >
          Confirmar
        </button>
      </div>
    </Dialogo>
  );
}
