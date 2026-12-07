import { Fragment, useId, useMemo, useState } from 'react';
import {
  aceitaCarga,
  aceitarOferta,
  ATAQUE_RIVAL,
  ataqueNaRota,
  mudarDefesa,
  rival,
  rotuloData,
  atribuirConjunto,
  cargasDaOrigem,
  CIDADES,
  conjuntoHipotetico,
  contextoRota,
  criarRota,
  FISCALIZACAO,
  mudarSobrepeso,
  SOBREPESO,
  distanciaKm,
  excluirRota,
  JORNADAS,
  maturidade,
  montarConjuntos,
  motoristasPorCavalo,
  mudarJornada,
  precoSpotTonelada,
  preverRota,
  preverRotaExistente,
  recusarOferta,
  retirarConjunto,
  rotaDoCavalo,
  validarNovaRota,
  VEICULOS,
  viagensMaximas,
  type Conjunto,
  type GameState,
  type Jornada,
  type OfertaContrato,
  type Rota,
  type TipoCarga,
  IMPLEMENTO_PADRAO,
  CONTRATOS,
  custoRescisao,
  rescindirContrato,
  panoramaRotas,
  planejarRotas,
  planejarFrota,
  distribuirOciosos,
  compararTrechos,
  trocarTrecho,
  type PlanoFrota,
  curvaRota,
  custoParado,
  CARGAS,
  type TipoImplemento,
  type LinhaPanorama,
} from '../sim';
import { useJogo } from '../store';
import { usePreferencias } from './preferencias';
import { Confirmar, Dialogo } from './Dialogo';
import { formatarKm, formatarMoeda, formatarNumero, formatarPct, rotuloVeiculo } from './formato';
import { TabelaPrevisao } from './Previsao';
import { nomeCarga, nomeCidade, nomeRota } from './rotulos';

/** Daqui para cima a aba vira lista: um cartão por rota com previsão inteira passa a ser parede de texto. */
const LIMITE_LISTA_COMPACTA = 6;

const CIDADES_ORDENADAS = [...CIDADES].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

function conjuntosOciosos(jogo: GameState): Conjunto[] {
  const alocados = rotaDoCavalo(jogo);
  return montarConjuntos(jogo.frota).conjuntos.filter((c) => !alocados.has(c.cavalo.id));
}

export function Rotas({ jogo }: { jogo: GameState }) {
  const ociosos = conjuntosOciosos(jogo);
  const alocados = montarConjuntos(jogo.frota).conjuntos.length - ociosos.length;
  const [pref, mudarPref] = usePreferencias();
  const idModo = useId();
  const compacta = pref.rotasCompactas ?? jogo.rotas.length >= LIMITE_LISTA_COMPACTA;

  return (
    <div className="pilha">
      <h1 className="titulo-tela">Rotas</h1>
      <dl className="indicadores">
        <div>
          <dt>Rotas abertas</dt>
          <dd>{jogo.rotas.length}</dd>
        </div>
        <div>
          <dt>Conjuntos rodando</dt>
          <dd>{alocados}</dd>
        </div>
        <div>
          <dt>Conjuntos ociosos</dt>
          <dd className={ociosos.length > 0 ? 'negativo' : ''}>{ociosos.length}</dd>
        </div>
        <div>
          <dt>Contratos ativos</dt>
          <dd>{jogo.contratos.length}</dd>
        </div>
        <div>
          <dt>Rotas sob ataque</dt>
          <dd className={jogo.ataques.length > 0 ? 'negativo' : ''}>{jogo.ataques.length}</dd>
        </div>
      </dl>

      {jogo.rotas.length === 0 && (
        <p className="cartao">Nenhuma rota aberta. Abra uma rota abaixo ou aceite um contrato, e coloque seu conjunto para rodar.</p>
      )}
      {(jogo.rotas.length >= 2 || (compacta && jogo.rotas.length > 0)) && (
        <div className="barra-modo">
          <span id={idModo}>Mostrar as rotas como</span>
          <div className="segmentado" role="radiogroup" aria-labelledby={idModo}>
            <label>
              <input type="radio" name="modo-rotas" checked={!compacta} onChange={() => mudarPref('rotasCompactas', false)} /> Cartões
            </label>
            <label>
              <input type="radio" name="modo-rotas" checked={compacta} onChange={() => mudarPref('rotasCompactas', true)} /> Lista compacta
            </label>
          </div>
        </div>
      )}
      {compacta && jogo.rotas.length > 0 ? (
        <PanoramaRotas jogo={jogo} ociosos={ociosos} />
      ) : (
        jogo.rotas.map((r) => <CartaoRota key={r.id} jogo={jogo} rota={r} ociosos={ociosos} />)
      )}

      <Ofertas jogo={jogo} />
      <MelhoresRotas jogo={jogo} ociosos={ociosos} />
      <NovaRota jogo={jogo} ociosos={ociosos} />
    </div>
  );
}

type Coluna = 'rota' | 'maturidade' | 'receita' | 'lucro' | 'margem';

const COLUNAS: readonly { chave: Coluna; rotulo: string }[] = [
  { chave: 'rota', rotulo: 'Rota' },
  { chave: 'maturidade', rotulo: 'Maturidade' },
  { chave: 'receita', rotulo: 'Receita na semana' },
  { chave: 'lucro', rotulo: 'Lucro na semana' },
  { chave: 'margem', rotulo: 'Margem' },
];

/** Verde só no lucro de verdade: rota parada fatura zero, e zero não é lucro. */
function sinal(v: number) {
  return v > 0 ? 'positivo' : v < 0 ? 'negativo' : '';
}

function valorDe(l: LinhaPanorama, c: Coluna): number | string {
  if (c === 'rota') return nomeRota(l.rota);
  return l[c];
}

/** Lista compacta: a carteira inteira numa tabela, ordenável, com o cartão completo a um clique. */
function PanoramaRotas({ jogo, ociosos }: { jogo: GameState; ociosos: Conjunto[] }) {
  const idTabela = useId();
  const idCartao = useId();
  const [ordem, setOrdem] = useState<Coluna>('lucro');
  const [crescente, setCrescente] = useState(true);
  const [aberta, setAberta] = useState<string | null>(null);
  const panorama = useMemo(() => panoramaRotas(jogo), [jogo]);

  const linhas = useMemo(() => {
    const sinal = crescente ? 1 : -1;
    return [...panorama.linhas].sort((a, b) => {
      const x = valorDe(a, ordem);
      const y = valorDe(b, ordem);
      if (typeof x === 'string' || typeof y === 'string') return sinal * String(x).localeCompare(String(y), 'pt-BR');
      return sinal * (x - y);
    });
  }, [panorama.linhas, ordem, crescente]);

  const escolhida = panorama.linhas.find((l) => l.rota.id === aberta) ?? null;

  function ordenarPor(c: Coluna) {
    if (c === ordem) setCrescente(!crescente);
    else {
      setOrdem(c);
      // Sempre crescente ao trocar de coluna: de A a Z no nome, e do pior para o melhor no dinheiro, que é o que se quer olhar.
      setCrescente(true);
    }
  }

  return (
    <section className="cartao">
      <div className="rolagem" tabIndex={0} role="region" aria-labelledby={idTabela}>
        <table className="tabela-previsao tabela-panorama">
          <caption id={idTabela}>
            Carteira de {panorama.linhas.length} rotas, pela previsão da semana que vem
          </caption>
          <thead>
            <tr>
              {COLUNAS.map((c) => (
                <th key={c.chave} scope="col" aria-sort={ordem === c.chave ? (crescente ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" className="botao-ordenar" onClick={() => ordenarPor(c.chave)}>
                    {c.rotulo}
                    <span aria-hidden="true" className="seta">
                      {ordem === c.chave ? (crescente ? '▲' : '▼') : ''}
                    </span>
                    <span className="sr-only">{ordem === c.chave ? (crescente ? ', ordenado do menor para o maior' : ', ordenado do maior para o menor') : ', ordenar por esta coluna'}</span>
                  </button>
                </th>
              ))}
              <th scope="col">Situação</th>
              <th scope="col">Cartão</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const nome = nomeRota(l.rota);
              const abertaAqui = aberta === l.rota.id;
              return (
                <Fragment key={l.rota.id}>
                  <tr className={abertaAqui ? 'linha-atual' : ''}>
                    <th scope="row">
                      {nome}
                      <span className="discreto"> · {nomeCarga(l.rota.carga)} · {formatarKm(l.distanciaKm)} · {l.conjuntos} {l.conjuntos === 1 ? 'conjunto' : 'conjuntos'}</span>
                    </th>
                    <td>{formatarPct(l.maturidade)}</td>
                    <td>{formatarMoeda(l.receita)}</td>
                    <td className={sinal(l.lucro)}>
                      <strong>{formatarMoeda(l.lucro)}</strong>
                    </td>
                    <td className={l.margem < 0 ? 'negativo' : ''}>{l.receita > 0 ? formatarPct(l.margem) : '—'}</td>
                    <td className="situacao">
                      {l.parada && <span className="selo selo-gravidade-alta">Parada</span>}
                      {l.atacada && <span className="selo selo-gravidade-media">Sob ataque</span>}
                      {l.comContrato && <span className="selo selo-normal">Contrato</span>}
                      {!l.parada && !l.atacada && !l.comContrato && <span className="discreto">No spot</span>}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="botao-secundario pequeno"
                        aria-expanded={abertaAqui}
                        aria-controls={abertaAqui ? idCartao : undefined}
                        onClick={() => setAberta(abertaAqui ? null : l.rota.id)}
                      >
                        {abertaAqui ? 'Fechar' : 'Abrir'} <span className="sr-only">o cartão de {nome}</span>
                      </button>
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Carteira</th>
              <td>—</td>
              <td>{formatarMoeda(panorama.receita)}</td>
              <td className={sinal(panorama.lucro)}>
                <strong>{formatarMoeda(panorama.lucro)}</strong>
              </td>
              <td className={panorama.margem < 0 ? 'negativo' : ''}>{panorama.receita > 0 ? formatarPct(panorama.margem) : '—'}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
      <div id={idCartao} className="cartao-expandido">
        {escolhida && <CartaoRota key={escolhida.rota.id} jogo={jogo} rota={escolhida.rota} ociosos={ociosos} />}
      </div>
      {panorama.rotasNoPrejuizo > 0 ? (
        <p className="nota-parado">
          <strong>
            {panorama.rotasNoPrejuizo} {panorama.rotasNoPrejuizo === 1 ? 'rota dá' : 'rotas dão'} prejuízo, somando {formatarMoeda(-panorama.prejuizo)} por semana.
          </strong>{' '}
          O lucro de cada rota já desconta o custo fixo dos conjuntos dela. Abra o cartão da pior e compare com outros trechos antes de fechar: rota nova
          recomeça a maturidade do zero.
        </p>
      ) : (
        <p className="dica">Toda rota aberta dá lucro na previsão desta semana, descontado o custo fixo dos conjuntos.</p>
      )}
    </section>
  );
}

function CartaoRota({ jogo, rota, ociosos }: { jogo: GameState; rota: Rota; ociosos: Conjunto[] }) {
  const agir = useJogo((s) => s.agir);
  const [fechando, setFechando] = useState(false);
  const [rescindindo, setRescindindo] = useState(false);
  const idSel = useId();
  const idTitulo = useId();
  const idJornada = useId();
  const porCavalo = motoristasPorCavalo(jogo);
  const conjuntos = montarConjuntos(jogo.frota).conjuntos.filter((c) => rota.conjuntos.includes(c.cavalo.id));
  const compativeis = ociosos.filter((c) => aceitaCarga(c.implemento, rota.carga));
  const [escolhido, setEscolhido] = useState('');
  const [comparando, setComparando] = useState(false);
  const alvo = compativeis.find((c) => c.cavalo.id === escolhido) ?? compativeis[0];
  const contrato = jogo.contratos.find((c) => c.rotaId === rota.id);
  const mat = maturidade(rota.semanasOperacao);
  const previsao = preverRotaExistente(jogo, rota, conjuntos);
  const u = rota.ultima;
  const nome = nomeRota(rota);

  return (
    <section className="cartao cartao-rota" aria-labelledby={idTitulo}>
      <div className="rota-topo">
        <div>
          <h2 id={idTitulo}>{nome}</h2>
          <p className="dica">
            {nomeCarga(rota.carga)} · {formatarKm(distanciaKm(rota.origemId, rota.destinoId))} · frete spot hoje{' '}
            {formatarMoeda(precoSpotTonelada(rota.origemId, rota.destinoId, rota.carga, jogo.semana))}/t
          </p>
        </div>
        <div className="maturidade">
          <label htmlFor={`${idTitulo}-mat`}>Maturidade {formatarPct(mat)}</label>
          <meter id={`${idTitulo}-mat`} min={0} max={1} value={mat} />
        </div>
      </div>

      <SituacaoRival jogo={jogo} rota={rota} />

      {contrato && (
        <p className="faixa-contrato">
          Contrato com <strong>{contrato.cliente}</strong>: {formatarNumero(contrato.toneladasSemana)} t/semana a {formatarMoeda(contrato.precoTonelada)}/t,
          faltam {contrato.semanasRestantes} semanas. Multa de {formatarMoeda(contrato.multaPorTonelada)} por tonelada não entregue.{' '}
          <button type="button" className="botao-link" onClick={() => setRescindindo(true)}>
            Rescindir <span className="sr-only">contrato com {contrato.cliente}</span>
          </button>
        </p>
      )}
      {contrato && (
        <Confirmar
          aberto={rescindindo}
          titulo={`Rescindir o contrato com ${contrato.cliente}?`}
          texto={
            <p>
              A multa de rescisão é de {formatarMoeda(custoRescisao(contrato))} ({Math.min(CONTRATOS.rescisaoSemanasMulta, contrato.semanasRestantes)} semanas do volume
              contratado). Sem rescindir, cada semana sem entrega custa até {formatarMoeda(contrato.toneladasSemana * contrato.multaPorTonelada)}. A rota continua aberta, no spot.
            </p>
          }
          confirmar="Rescindir contrato"
          perigo
          onFechar={() => setRescindindo(false)}
          onConfirmar={() => {
            setRescindindo(false);
            agir((e) => rescindirContrato(e, contrato.id), `Contrato com ${contrato.cliente} rescindido.`);
          }}
        />
      )}

      <div className="rota-colunas">
        <div>
          <h3>Conjuntos ({conjuntos.length})</h3>
          {conjuntos.length === 0 ? (
            <p className="alerta-suave">Rota parada: sem conjunto ela perde maturidade{contrato ? ' e gera multa do contrato' : ''}.</p>
          ) : (
            <ul className="lista-simples">
              {conjuntos.map((c) => (
                <li key={c.cavalo.id}>
                  <span>
                    {rotuloVeiculo(c.cavalo)} + {rotuloVeiculo(c.implemento)} ·{' '}
                    {textoEquipe(porCavalo.get(c.cavalo.id)?.map((m) => m.nome) ?? [], JORNADAS[rota.jornada].motoristas)}
                  </span>
                  <button
                    type="button"
                    className="botao-link"
                    onClick={() => agir((e) => retirarConjunto(e, c.cavalo.id), `Conjunto retirado de ${nome}.`)}
                  >
                    Retirar <span className="sr-only">{rotuloVeiculo(c.cavalo)} de {nome}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {compativeis.length > 0 && alvo ? (
            <div className="acoplar">
              <label htmlFor={idSel}>Colocar na rota</label>
              <select id={idSel} value={alvo.cavalo.id} onChange={(e) => setEscolhido(e.target.value)}>
                {compativeis.map((c) => (
                  <option key={c.cavalo.id} value={c.cavalo.id}>
                    {rotuloVeiculo(c.cavalo)} + {rotuloVeiculo(c.implemento)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="botao-secundario pequeno"
                onClick={() => agir((e) => atribuirConjunto(e, rota.id, alvo.cavalo.id), `Conjunto colocado em ${nome}.`)}
              >
                Colocar <span className="sr-only">em {nome}</span>
              </button>
            </div>
          ) : (
            <p className="dica">Nenhum conjunto ocioso que leve {nomeCarga(rota.carga).toLowerCase()}.</p>
          )}

          <div className="campo campo-jornada">
            <label htmlFor={idJornada}>Jornada dos motoristas</label>
            <select
              id={idJornada}
              value={rota.jornada}
              onChange={(ev) => agir((e) => mudarJornada(e, rota.id, ev.target.value as Jornada), `Jornada de ${nome}: ${JORNADAS[ev.target.value as Jornada].nome}.`)}
            >
              {(Object.keys(JORNADAS) as Jornada[]).map((j) => (
                <option key={j} value={j}>
                  {JORNADAS[j].nome} — {JORNADAS[j].horasSemana} h/semana
                </option>
              ))}
            </select>
            <p className={JORNADAS[rota.jornada].legal ? 'dica' : 'erro-campo'}>{JORNADAS[rota.jornada].descricao}</p>
          </div>
          <div className="campo-check">
            <input
              id={`${idJornada}-peso`}
              type="checkbox"
              checked={rota.sobrepeso}
              onChange={(ev) =>
                agir(
                  (e) => mudarSobrepeso(e, rota.id, ev.target.checked),
                  ev.target.checked ? `${nome}: carregando acima do limite de peso.` : `${nome}: carga dentro do limite legal.`,
                )
              }
            />
            <label htmlFor={`${idJornada}-peso`}>
              Carregar acima do limite de peso (+{formatarPct(SOBREPESO.cargaExtra)} de carga, mais desgaste e multa de {formatarMoeda(FISCALIZACAO.multaPeso)} se a
              balança pegar)
            </label>
          </div>
          <div className="campo-check">
            <input
              id={`${idJornada}-defesa`}
              type="checkbox"
              checked={rota.defesaPreco}
              onChange={(ev) =>
                agir(
                  (e) => mudarDefesa(e, rota.id, ev.target.checked),
                  ev.target.checked ? `${nome}: ataques de rivais serão respondidos no preço.` : `${nome}: sem resposta no preço a ataques.`,
                )
              }
            />
            <label htmlFor={`${idJornada}-defesa`}>
              Responder a ataques de rivais baixando o preço (perde {formatarPct(ATAQUE_RIVAL.quedaVolumeDefendida)} do spot em vez de{' '}
              {formatarPct(ATAQUE_RIVAL.quedaVolume)}, mas o frete cai {formatarPct(ATAQUE_RIVAL.quedaPrecoDefendida)}; o rival tende a desistir antes)
            </label>
          </div>

          <h3>Última semana</h3>
          {u ? (
            <dl className="ficha">
              <dt>Capacidade</dt>
              <dd>{formatarNumero(u.capacidadeT)} t</dd>
              <dt>Demanda spot</dt>
              <dd>{formatarNumero(u.demandaSpotT)} t</dd>
              <dt>Transportado</dt>
              <dd>
                {formatarNumero(u.spotT + u.contratoT)} t{u.contratoFaltaT > 0 && <span className="negativo"> (faltaram {formatarNumero(u.contratoFaltaT)} t do contrato)</span>}
              </dd>
              <dt>Receita</dt>
              <dd>{formatarMoeda(u.receita)}</dd>
              <dt>Contribuição</dt>
              <dd className={u.contribuicao < 0 ? 'negativo' : ''}>{formatarMoeda(u.contribuicao)}</dd>
            </dl>
          ) : (
            <p className="dica">Ainda não rodou.</p>
          )}
        </div>
        <TabelaPrevisao previsao={previsao} titulo={`Previsão semanal de ${nome}, incluindo custos fixos dos conjuntos`} />
      </div>

      <div className="acoes-linha">
        <button
          type="button"
          className="botao-secundario pequeno"
          onClick={() => setComparando(true)}
          disabled={!!contrato || conjuntos.length === 0}
          title={contrato ? 'Há contrato ativo: rescinda antes de trocar de trecho' : conjuntos.length === 0 ? 'A rota precisa de um conjunto para comparar' : undefined}
        >
          Comparar com outros trechos <span className="sr-only">para {nome}</span>
        </button>
        <button type="button" className="botao-link perigo" onClick={() => setFechando(true)} disabled={!!contrato} title={contrato ? 'Há contrato ativo: rescinda antes de fechar' : undefined}>
          Fechar rota <span className="sr-only">{nome}</span>
        </button>
      </div>
      <DialogoTrechos jogo={jogo} rota={rota} aberto={comparando} onFechar={() => setComparando(false)} />
      <Confirmar
        aberto={fechando}
        titulo={`Fechar ${nome}?`}
        texto={<p>Os conjuntos ficam ociosos e a maturidade da rota se perde.</p>}
        confirmar="Fechar rota"
        perigo
        onFechar={() => setFechando(false)}
        onConfirmar={() => {
          setFechando(false);
          agir((e) => excluirRota(e, rota.id), `Rota fechada: ${nome}.`);
        }}
      />
    </section>
  );
}

function Ofertas({ jogo }: { jogo: GameState }) {
  const agir = useJogo((s) => s.agir);
  const [semCaminhao, setSemCaminhao] = useState<OfertaContrato | null>(null);
  const ociosos = conjuntosOciosos(jogo);
  const aceitar = (o: OfertaContrato) => agir((e) => aceitarOferta(e, o.id), `Contrato fechado com ${o.cliente}.`);
  return (
    <section className="cartao" aria-labelledby="t-ofertas">
      <h2 id="t-ofertas">Ofertas de contrato ({jogo.ofertas.length})</h2>
      <p className="dica">
        Contrato garante volume e preço fixo o ano todo, sem sazonalidade. Volume não entregue paga multa. Novas ofertas chegam a cada 4 semanas.
      </p>
      {jogo.ofertas.length === 0 ? (
        <p>Nenhuma oferta no momento.</p>
      ) : (
        <ul className="lista-cartoes">
          {jogo.ofertas.map((o) => (
            <CartaoOferta
              key={o.id}
              jogo={jogo}
              oferta={o}
              ociosos={ociosos}
              onAceitar={() => (conjuntosFaltando(o, ociosos) > 0 ? setSemCaminhao(o) : aceitar(o))}
              onRecusar={() => agir((e) => recusarOferta(e, o.id), 'Oferta recusada.')}
            />
          ))}
        </ul>
      )}
      {semCaminhao && (
        <Confirmar
          aberto
          titulo={`Aceitar sem caminhão livre?`}
          texto={
            <p>
              Você não tem conjuntos ociosos suficientes para o contrato com {semCaminhao.cliente}. Até colocar caminhão na rota, a multa chega a{' '}
              {formatarMoeda(semCaminhao.toneladasSemana * semCaminhao.multaPorTonelada)} por semana. Rescindir depois custa até {formatarMoeda(custoRescisao({ ...semCaminhao, semanasRestantes: semCaminhao.duracaoSemanas }))}.
            </p>
          }
          confirmar="Aceitar mesmo assim"
          perigo
          onFechar={() => setSemCaminhao(null)}
          onConfirmar={() => {
            aceitar(semCaminhao);
            setSemCaminhao(null);
          }}
        />
      )}
    </section>
  );
}

function SituacaoRival({ jogo, rota }: { jogo: GameState; rota: Rota }) {
  const a = ataqueNaRota(jogo, rota.id);
  if (a) {
    const queda = rota.defesaPreco ? ATAQUE_RIVAL.quedaVolumeDefendida : ATAQUE_RIVAL.quedaVolume;
    const preco = rota.defesaPreco ? ATAQUE_RIVAL.quedaPrecoDefendida : ATAQUE_RIVAL.quedaPreco;
    return (
      <p className="faixa-ataque">
        <strong>{rival(a.rivalId).nome}</strong> está atacando esta rota até {rotuloData(a.ate)}: {formatarPct(queda)} a menos de carga spot e frete{' '}
        {formatarPct(preco)} mais barato.{' '}
        {rota.defesaPreco ? 'Você está respondendo no preço.' : 'Sem resposta, a rota também perde maturidade.'} Contratos não são afetados.
      </p>
    );
  }
  if (rota.protegidaAte > jogo.semana) return <p className="dica">Trégua dos rivais até {rotuloData(rota.protegidaAte)}.</p>;
  return null;
}

function conjuntosFaltando(o: OfertaContrato, ociosos: Conjunto[]): number {
  const porConjunto = viagensMaximas(distanciaKm(o.origemId, o.destinoId), 0) * VEICULOS[IMPLEMENTO_PADRAO[o.carga]].capacidadeT;
  const livres = ociosos.filter((c) => aceitaCarga(c.implemento, o.carga)).length;
  return Math.ceil(o.toneladasSemana / porConjunto) - livres;
}

function CartaoOferta({
  jogo,
  oferta: o,
  ociosos,
  onAceitar,
  onRecusar,
}: {
  jogo: GameState;
  oferta: OfertaContrato;
  ociosos: Conjunto[];
  onAceitar: () => void;
  onRecusar: () => void;
}) {
  const km = distanciaKm(o.origemId, o.destinoId);
  const impl = IMPLEMENTO_PADRAO[o.carga];
  const porConjunto = viagensMaximas(km, 0) * VEICULOS[impl].capacidadeT;
  const necessarios = Math.ceil(o.toneladasSemana / porConjunto);
  const spot = precoSpotTonelada(o.origemId, o.destinoId, o.carga, jogo.semana);
  const livres = ociosos.filter((c) => aceitaCarga(c.implemento, o.carga)).length;
  return (
    <li className="oferta">
      <h3>
        {o.cliente}
        {o.renovacao && <span className="selo selo-renovacao">Renovação</span>}
      </h3>
      <p>
        <strong>{nomeRota(o)}</strong> · {nomeCarga(o.carga)} · {formatarKm(km)}
      </p>
      <dl className="ficha">
        <dt>Volume</dt>
        <dd>{formatarNumero(o.toneladasSemana)} t/semana por {o.duracaoSemanas} semanas</dd>
        <dt>Preço</dt>
        <dd>
          {formatarMoeda(o.precoTonelada)}/t (spot hoje: {formatarMoeda(spot)}/t)
        </dd>
        <dt>Receita semanal</dt>
        <dd>{formatarMoeda(o.toneladasSemana * o.precoTonelada)}</dd>
        <dt>Multa</dt>
        <dd>{formatarMoeda(o.multaPorTonelada)} por t não entregue</dd>
        <dt>Precisa de</dt>
        <dd>
          ~{necessarios} {necessarios === 1 ? 'conjunto' : 'conjuntos'} com {VEICULOS[impl].nome.toLowerCase()}
        </dd>
        <dt>Validade</dt>
        <dd>{textoValidade(o.expiraEm - jogo.semana)}</dd>
      </dl>
      {o.disputadaPor && (
        <p className="alerta-suave">
          Disputada por <strong>{rival(o.disputadaPor).nome}</strong>: o rival pode fechar com o cliente antes de você.
        </p>
      )}
      {livres < necessarios && (
        <p className="alerta-suave">
          {livres === 0 ? 'Você não tem conjunto ocioso' : livres === 1 ? 'Você só tem 1 conjunto ocioso' : `Você só tem ${livres} conjuntos ociosos`} para esta
          carga. Sem capacidade, a multa chega a {formatarMoeda(o.toneladasSemana * o.multaPorTonelada)} por semana.
        </p>
      )}
      <div className="acoes-linha">
        <button type="button" className="botao-principal pequeno" onClick={onAceitar}>
          Aceitar <span className="sr-only">contrato de {o.cliente}</span>
        </button>
        <button type="button" className="botao-secundario pequeno" onClick={onRecusar}>
          Recusar <span className="sr-only">contrato de {o.cliente}</span>
        </button>
      </div>
    </li>
  );
}

const IMPLEMENTOS = (Object.keys(VEICULOS) as (keyof typeof VEICULOS)[]).filter((t): t is TipoImplemento => t !== 'cavalo');

function MelhoresRotas({ jogo, ociosos }: { jogo: GameState; ociosos: Conjunto[] }) {
  const agir = useJogo((s) => s.agir);
  const idSel = useId();
  const idCarga = useId();
  const idTabela = useId();
  const opcoes = [
    ...ociosos.map((c) => ({ valor: c.cavalo.id, rotulo: `${rotuloVeiculo(c.cavalo)} + ${rotuloVeiculo(c.implemento)} (ocioso)`, ocioso: c as Conjunto | null, impl: c.implemento.tipo as TipoImplemento })),
    ...IMPLEMENTOS.map((t) => ({ valor: `novo:${t}`, rotulo: `Conjunto novo com ${VEICULOS[t].nome.toLowerCase()}`, ocioso: null as Conjunto | null, impl: t })),
  ];
  const [escolha, setEscolha] = useState('');
  const [filtroCarga, setFiltroCarga] = useState('');
  const [distribuindo, setDistribuindo] = useState(false);
  const atual = opcoes.find((o) => o.valor === escolha) ?? opcoes[0]!;
  const cargasDoConjunto = CARGAS.filter((c) => aceitaCarga(atual.impl, c));
  const carga = cargasDoConjunto.includes(filtroCarga as TipoCarga) ? (filtroCarga as TipoCarga) : undefined;
  const plano = useMemo(
    () => planejarRotas(jogo, atual.ocioso ?? conjuntoHipotetico(atual.impl, jogo.semana), { carga }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jogo, atual.valor, carga],
  );

  function abrir(o: string, d: string, c: TipoCarga) {
    const conj = atual.ocioso;
    if (!conj) return;
    agir((e) => {
      const r = criarRota(e, o, d, c);
      if (!r.ok) return r;
      return atribuirConjunto(r.estado, r.estado.rotas.at(-1)!.id, conj.cavalo.id);
    }, `Rota aberta: ${nomeRota({ origemId: o, destinoId: d })}, com um conjunto rodando.`);
  }

  const horizonte = plano.melhores[0]?.curva.horizonteSemanas ?? 0;
  const parado = custoParado(jogo, atual.ocioso ?? conjuntoHipotetico(atual.impl, jogo.semana));

  return (
    <section className="cartao" aria-labelledby="t-melhores">
      <h2 id="t-melhores">Planejador de rotas</h2>
      <p className="dica">
        Rota nova começa com pouca carga e melhora ao amadurecer, então o lucro da primeira semana engana. A coluna que decide é o{' '}
        <strong>resultado acumulado</strong>, que já desconta o prejuízo do começo; a de <strong>consumo até virar</strong> diz quanto de caixa
        a rota pede emprestado no caminho.
      </p>
      <div className="campos-linha">
        <div className="campo">
          <label htmlFor={idSel}>Para o conjunto</label>
          <select id={idSel} value={atual.valor} onChange={(ev) => setEscolha(ev.target.value)}>
            {opcoes.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={idCarga}>Carga</label>
          <select id={idCarga} value={carga ?? ''} onChange={(ev) => setFiltroCarga(ev.target.value)}>
            <option value="">Todas que este conjunto leva</option>
            {cargasDoConjunto.map((c) => (
              <option key={c} value={c}>
                {nomeCarga(c)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="dica">
        {plano.possiveis} {plano.possiveis === 1 ? 'rota possível' : 'rotas possíveis'}{carga ? ` de ${nomeCarga(carga).toLowerCase()}` : ''} a partir das suas
        filiais; {plano.promissoras} {plano.promissoras === 1 ? 'dá' : 'dão'} lucro com a rota madura.
      </p>
      {ociosos.length >= 2 && (
        <p className="nota-parado">
          <strong>{ociosos.length} conjuntos parados, queimando caixa na garagem.</strong>{' '}
          Em vez de escolher a rota de cada um à mão, o planejador abre a melhor rota livre para cada conjunto de uma vez.{' '}
          <button type="button" className="botao-secundario pequeno" onClick={() => setDistribuindo(true)}>
            Distribuir os {ociosos.length} conjuntos
          </button>
        </p>
      )}
      {ociosos.length >= 2 && <DialogoDistribuir jogo={jogo} aberto={distribuindo} onFechar={() => setDistribuindo(false)} />}
      <p className="nota-parado">
        Parado, este conjunto custa <strong>{formatarMoeda(parado)}</strong> por semana em salário, estrutura, seguro e depreciação. O lucro abaixo já
        desconta esse custo: rota que perde menos que isso ainda é melhor do que deixar o caminhão na garagem.
      </p>
      {plano.melhores.length === 0 ? (
        <p>{carga ? `Nenhuma rota de ${nomeCarga(carga).toLowerCase()} perto das suas filiais: nem toda região gera essa carga.` : 'Nenhuma rota nova possível para este conjunto perto das filiais.'}</p>
      ) : (
        <div className="rolagem" tabIndex={0} role="region" aria-labelledby={idTabela}>
          <table className="tabela-previsao tabela-melhores">
            <caption id={idTabela}>Melhores rotas para: {atual.rotulo}</caption>
            <thead>
              <tr>
                <th scope="col">Rota</th>
                <th scope="col">Carga</th>
                <th scope="col">Distância</th>
                <th scope="col">Lucro na 1ª semana</th>
                <th scope="col">Fica positiva em</th>
                <th scope="col">Caixa que consome</th>
                <th scope="col">Lucro com a rota madura</th>
                <th scope="col">Acumulado em {horizonte} semanas</th>
                {atual.ocioso && <th scope="col">Ação</th>}
              </tr>
            </thead>
            <tbody>
              {plano.melhores.map((x) => {
                const nome = nomeRota(x);
                return (
                  <tr key={`${x.origemId}-${x.destinoId}-${x.carga}`}>
                    <th scope="row">{nome}</th>
                    <td>{nomeCarga(x.carga)}</td>
                    <td>{formatarKm(distanciaKm(x.origemId, x.destinoId))}</td>
                    <td className={x.previsao.agora.lucro < 0 ? 'negativo' : ''}>{formatarMoeda(x.previsao.agora.lucro)}</td>
                    <td>{rotuloSemanasAteLucro(x.curva.semanasAteLucro, horizonte)}</td>
                    <td className={x.curva.buraco < 0 ? 'negativo' : ''}>{x.curva.buraco < 0 ? formatarMoeda(-x.curva.buraco) : '—'}</td>
                    <td className={x.previsao.madura.lucro < 0 ? 'negativo' : ''}>{formatarMoeda(x.previsao.madura.lucro)}</td>
                    <td className={x.curva.acumulado < 0 ? 'negativo' : 'positivo'}>
                      <strong>{formatarMoeda(x.curva.acumulado)}</strong>
                    </td>
                    {atual.ocioso && (
                      <td>
                        <button type="button" className="botao-secundario pequeno" onClick={() => abrir(x.origemId, x.destinoId, x.carga)}>
                          Abrir <span className="sr-only">{nome} ({nomeCarga(x.carga).toLowerCase()})</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!atual.ocioso && <p className="dica">Para abrir uma destas rotas, compre o conjunto na aba Frota.</p>}
    </section>
  );
}

/** A rota aberta contra as melhores rotas novas, no mesmo horizonte: trocar de trecho compensa? */
function DialogoTrechos({ jogo, rota, aberto, onFechar }: { jogo: GameState; rota: Rota; aberto: boolean; onFechar: () => void }) {
  const agir = useJogo((s) => s.agir);
  const idTabela = useId();
  const alt = useMemo(() => (aberto ? compararTrechos(jogo, rota) : null), [jogo, rota, aberto]);
  const nome = nomeRota(rota);
  const horizonte = alt?.atual.horizonteSemanas ?? 0;
  return (
    <Dialogo aberto={aberto} largo titulo={`Trocar ${nome} de trecho`} onFechar={onFechar}>
      <div className="dialogo-corpo">
        {!alt ? (
          <p>Não dá para comparar agora: a rota precisa estar rodando e sem contrato ativo.</p>
        ) : (
          <>
            <p>
              A rota de hoje entra com a maturidade que já conquistou ({formatarPct(maturidade(rota.semanasOperacao))}); as alternativas começam do
              zero e pagam a rampa. O que decide é o acumulado nas próximas {horizonte} semanas.
            </p>
            <div className="rolagem" tabIndex={0} role="region" aria-labelledby={idTabela}>
              <table className="tabela-previsao tabela-melhores">
                <caption id={idTabela}>Trechos para os conjuntos de {nome}</caption>
                <thead>
                  <tr>
                    <th scope="col">Trecho</th>
                    <th scope="col">Fica positiva em</th>
                    <th scope="col">Acumulado em {horizonte} semanas</th>
                    <th scope="col">Diferença</th>
                    <th scope="col">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="linha-atual">
                    <th scope="row">
                      {nome} <span className="discreto">(hoje)</span>
                    </th>
                    <td>{rotuloSemanasAteLucro(alt.atual.semanasAteLucro, horizonte)}</td>
                    <td className={alt.atual.acumulado < 0 ? 'negativo' : 'positivo'}>
                      <strong>{formatarMoeda(alt.atual.acumulado)}</strong>
                    </td>
                    <td>—</td>
                    <td>—</td>
                  </tr>
                  {alt.melhores.map((x) => {
                    const dif = x.curva.acumulado - alt.atual.acumulado;
                    return (
                      <tr key={`${x.origemId}-${x.destinoId}-${x.carga}`}>
                        <th scope="row">
                          {nomeRota(x)} <span className="discreto">({nomeCarga(x.carga).toLowerCase()})</span>
                        </th>
                        <td>{rotuloSemanasAteLucro(x.curva.semanasAteLucro, horizonte)}</td>
                        <td className={x.curva.acumulado < 0 ? 'negativo' : 'positivo'}>{formatarMoeda(x.curva.acumulado)}</td>
                        <td className={dif < 0 ? 'negativo' : 'positivo'}>
                          <strong>
                            {dif > 0 ? '+' : ''}
                            {formatarMoeda(dif)}
                          </strong>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="botao-secundario pequeno"
                            disabled={dif <= 0}
                            onClick={() => {
                              onFechar();
                              agir(
                                (e) => trocarTrecho(e, rota.id, x.origemId, x.destinoId, x.carga),
                                `Trecho trocado: ${nome} virou ${nomeRota(x)}.`,
                              );
                            }}
                          >
                            Trocar <span className="sr-only">{nome} por {nomeRota(x)}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className={alt.ganho > 0 ? 'resumo-maturacao' : 'resumo-maturacao alerta-suave'}>
              {alt.melhores.length === 0 ? (
                <>Não há trecho novo para estes conjuntos a partir das suas filiais. Para ter escolha, abra uma filial em outra região.</>
              ) : alt.ganho > 0 ? (
                <>
                  Trocar pelo melhor trecho rende <strong className="positivo">{formatarMoeda(alt.ganho)}</strong> a mais em {horizonte} semanas,
                  mesmo perdendo a maturidade conquistada.
                </>
              ) : (
                <>
                  Nenhum trecho novo compensa a troca: a maturidade que esta rota já tem vale mais do que começar de novo em outro lugar. Diferença
                  para o melhor candidato: <strong className="negativo">{formatarMoeda(alt.ganho)}</strong>.
                </>
              )}
            </p>
          </>
        )}
      </div>
      <div className="dialogo-acoes">
        <button type="button" className="botao-secundario" onClick={onFechar}>
          Fechar
        </button>
      </div>
    </Dialogo>
  );
}

/** Uma rota nova para cada conjunto ocioso, de uma vez, com a conta inteira antes de confirmar. */
function DialogoDistribuir({ jogo, aberto, onFechar }: { jogo: GameState; aberto: boolean; onFechar: () => void }) {
  // Só calcula com o diálogo aberto: o plano roda um planejador por conjunto ocioso.
  const plano = useMemo(() => (aberto ? planejarFrota(jogo) : null), [jogo, aberto]);
  return (
    <Dialogo aberto={aberto} largo titulo={plano ? `Distribuir ${plano.ociosos.length} conjuntos ociosos` : ''} onFechar={onFechar}>
      {plano && <CorpoDistribuir plano={plano} onFechar={onFechar} />}
    </Dialogo>
  );
}

function CorpoDistribuir({ plano, onFechar }: { plano: PlanoFrota; onFechar: () => void }) {
  const agir = useJogo((s) => s.agir);
  const idTabela = useId();
  const horizonte = plano.alocacoes[0]?.rota.curva.horizonteSemanas ?? 0;
  const quantas = plano.alocacoes.length;
  return (
    <>
      <div className="dialogo-corpo">
        {quantas === 0 ? (
          <p>
            Nenhuma rota nova livre rende mais do que deixar estes conjuntos parados, e parados eles custam{' '}
            <strong>{formatarMoeda(plano.custoParados)}</strong> por semana. Abrir uma filial em outra região põe rotas novas ao alcance.
          </p>
        ) : (
          <>
            <p>
              Abre <strong>{quantas === 1 ? 'uma rota' : `${quantas} rotas`}</strong>, a melhor livre para cada conjunto, e põe cada um a rodar na
              sua.
            </p>
            <div className="rolagem" tabIndex={0} role="region" aria-labelledby={idTabela}>
              <table className="tabela-previsao tabela-melhores">
                <caption id={idTabela}>Distribuição proposta</caption>
                <thead>
                  <tr>
                    <th scope="col">Conjunto</th>
                    <th scope="col">Rota</th>
                    <th scope="col">Fica positiva em</th>
                    <th scope="col">Acumulado em {horizonte} semanas</th>
                  </tr>
                </thead>
                <tbody>
                  {plano.alocacoes.map((a) => (
                    <tr key={a.conjunto.cavalo.id}>
                      <th scope="row">{rotuloVeiculo(a.conjunto.cavalo)}</th>
                      <td>
                        {nomeRota(a.rota)} <span className="discreto">({nomeCarga(a.rota.carga).toLowerCase()})</span>
                      </td>
                      <td>{rotuloSemanasAteLucro(a.rota.curva.semanasAteLucro, horizonte)}</td>
                      <td className={a.rota.curva.acumulado < 0 ? 'negativo' : 'positivo'}>
                        <strong>{formatarMoeda(a.rota.curva.acumulado)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={`resumo-maturacao${plano.acumulado < 0 ? ' alerta-suave' : ''}`}>
              Juntas, as rotas consomem até <strong>{formatarMoeda(-plano.buraco)}</strong> de caixa no caminho e acumulam{' '}
              <strong className={plano.acumulado < 0 ? 'negativo' : 'positivo'}>{formatarMoeda(plano.acumulado)}</strong> em {horizonte} semanas.
              Parados na garagem, estes conjuntos custariam <strong>{formatarMoeda(plano.custoParados * horizonte)}</strong> no mesmo período.
            </p>
          </>
        )}
        {plano.semRota.length > 0 && (
          <p className="alerta-suave">
            {plano.semRota.length === 1 ? 'Um conjunto fica' : `${plano.semRota.length} conjuntos ficam`} de fora: não sobrou rota nova livre que
            renda mais do que a garagem. Abrir filial em outra região põe rotas novas ao alcance.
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
          disabled={quantas === 0}
          onClick={() => {
            agir(distribuirOciosos, `${quantas === 1 ? 'Uma rota aberta' : `${quantas} rotas abertas`}, uma para cada conjunto ocioso.`);
            onFechar();
          }}
        >
          {quantas === 1 ? 'Abrir a rota' : `Abrir as ${quantas} rotas`}
        </button>
      </div>
    </>
  );
}

/**
 * O que a tabela de uma semana não conta: quando a rota vira e quanto deixa no fim das contas.
 * "Fica positiva" é a primeira semana no azul; a sazonalidade pode derrubar alguma semana depois,
 * e é por isso que quem decide é o acumulado.
 */
function ResumoMaturacao({ jogo, origem, destino, carga, conjunto }: { jogo: GameState; origem: string; destino: string; carga: TipoCarga; conjunto: Conjunto }) {
  const curva = useMemo(
    () => curvaRota({ ...contextoRota(jogo, origem, destino), origemId: origem, destinoId: destino, carga, semana: jogo.semana, dificuldade: jogo.empresa.dificuldade, conjuntos: [conjunto] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jogo, origem, destino, carga, conjunto.cavalo.id],
  );
  return (
    <p className={`resumo-maturacao${curva.acumulado < 0 ? ' alerta-suave' : ''}`}>
      Rodando sempre, esta rota {curva.semanasAteLucro === null ? <>não fica positiva em {curva.horizonteSemanas} semanas</> : <>fica positiva na <strong>{rotuloSemanasAteLucro(curva.semanasAteLucro, curva.horizonteSemanas)}</strong> de operação</>}
      {curva.buraco < 0 && <>, consome até <strong>{formatarMoeda(-curva.buraco)}</strong> de caixa no caminho</>} e acumula{' '}
      <strong className={curva.acumulado < 0 ? 'negativo' : 'positivo'}>{formatarMoeda(curva.acumulado)}</strong> em {curva.horizonteSemanas} semanas.
    </p>
  );
}

function rotuloSemanasAteLucro(semanas: number | null, horizonte: number): string {
  if (semanas === null) return `nunca em ${horizonte} semanas`;
  if (semanas === 0) return 'já na 1ª semana';
  return `${semanas + 1}ª semana`;
}

function NovaRota({ jogo, ociosos }: { jogo: GameState; ociosos: Conjunto[] }) {
  const agir = useJogo((s) => s.agir);
  const sede = jogo.filiais.find((f) => f.sede)?.cidadeId ?? CIDADES_ORDENADAS[0]!.id;
  const [origem, setOrigem] = useState(sede);
  const cargasPossiveis = cargasDaOrigem(origem);
  const [destino, setDestino] = useState(CIDADES_ORDENADAS.find((c) => c.id !== sede && distanciaKm(sede, c.id) >= 300)?.id ?? '');
  const [cargaEscolhida, setCarga] = useState<TipoCarga>('seca');
  const carga = cargasPossiveis.includes(cargaEscolhida) ? cargaEscolhida : (cargasPossiveis[0] ?? 'seca');
  const ids = { o: useId(), d: useId(), c: useId(), e: useId() };
  const erro = destino === '' ? null : validarNovaRota(jogo, origem, destino, carga);
  const usaOcioso = ociosos.find((c) => aceitaCarga(c.implemento, carga));
  const conjunto = usaOcioso ?? conjuntoHipotetico(IMPLEMENTO_PADRAO[carga], jogo.semana);
  const previsao = erro || destino === ''
    ? null
    : preverRota({
        ...contextoRota(jogo, origem, destino),
        origemId: origem,
        destinoId: destino,
        carga,
        semana: jogo.semana,
        dificuldade: jogo.empresa.dificuldade,
        maturidade: 0,
        conjuntos: [conjunto],
      });

  function abrir() {
    const deuCerto = agir((e) => {
      const r = criarRota(e, origem, destino, carga);
      if (!r.ok) return r;
      if (usaOcioso) {
        const a = atribuirConjunto(r.estado, r.estado.rotas.at(-1)!.id, usaOcioso.cavalo.id);
        if (a.ok) return a;
      }
      return r;
    }, `Rota aberta: ${nomeRota({ origemId: origem, destinoId: destino })}${usaOcioso ? ', com um conjunto rodando' : ''}.`);
    if (deuCerto) setDestino('');
  }

  return (
    <section className="cartao" aria-labelledby="t-nova-rota">
      <h2 id="t-nova-rota">Abrir nova rota</h2>
      <p className="dica">Origem ou destino precisa ficar perto de uma filial. Veja a previsão antes de abrir.</p>
      <div className="campos-linha">
        <div className="campo">
          <label htmlFor={ids.o}>Origem</label>
          <select id={ids.o} value={origem} onChange={(e) => setOrigem(e.target.value)}>
            {CIDADES_ORDENADAS.map((c) => (
              <option key={c.id} value={c.id}>
                {nomeCidade(c.id)}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={ids.d}>Destino</label>
          <select id={ids.d} value={destino} onChange={(e) => setDestino(e.target.value)}>
            <option value="">Escolha…</option>
            {CIDADES_ORDENADAS.filter((c) => c.id !== origem).map((c) => (
              <option key={c.id} value={c.id}>
                {nomeCidade(c.id)} — {formatarKm(distanciaKm(origem, c.id))}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={ids.c}>Carga</label>
          <select id={ids.c} value={carga} onChange={(e) => setCarga(e.target.value as TipoCarga)} disabled={cargasPossiveis.length === 0}>
            {cargasPossiveis.map((c) => (
              <option key={c} value={c}>
                {nomeCarga(c)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {destino === '' ? (
        <p className="dica">Escolha o destino para ver a previsão.</p>
      ) : erro ? (
        <p id={ids.e} className="erro-campo">
          {erro}
        </p>
      ) : (
        previsao && (
          <>
            <p>
              Previsão com{' '}
              {usaOcioso ? (
                <>
                  seu conjunto ocioso <strong>{rotuloVeiculo(usaOcioso.cavalo)} + {rotuloVeiculo(usaOcioso.implemento)}</strong>
                </>
              ) : (
                <>um conjunto novo de {VEICULOS[IMPLEMENTO_PADRAO[carga]].nome.toLowerCase()} (você não tem conjunto ocioso compatível)</>
              )}
              :
            </p>
            <TabelaPrevisao previsao={previsao} titulo={`Previsão semanal da nova rota ${nomeRota({ origemId: origem, destinoId: destino })}`} />
            <ResumoMaturacao jogo={jogo} origem={origem} destino={destino} carga={carga} conjunto={conjunto} />
          </>
        )
      )}
      <button type="button" className="botao-principal" onClick={abrir} disabled={destino === '' || !!erro} aria-describedby={erro && destino ? ids.e : undefined}>
        Abrir rota
      </button>
    </section>
  );
}

function textoEquipe(nomes: string[], vagas: number): string {
  const terceiros = Math.max(0, vagas - nomes.length);
  const partes = [...nomes.slice(0, vagas)];
  if (terceiros > 0) partes.push(terceiros === 1 ? 'terceirizado' : `${terceiros} terceirizados`);
  return partes.join(' e ');
}

export function textoValidade(semanas: number): string {
  return semanas <= 1 ? 'só esta semana' : `por mais ${semanas} semanas`;
}
