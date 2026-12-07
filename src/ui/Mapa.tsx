import { useId, useState } from 'react';
import {
  abrirFilial,
  CIDADES,
  cidade,
  custoSemanalFiliais,
  fecharFilial,
  FILIAIS,
  OPERACAO,
  cargasDaOrigem,
  contribuicaoPorRota,
  distanciaKm,
  forcaRival,
  pertoDeFilial,
  regioesComChuva,
  RIVAIS,
  rivalMaisForte,
  rotuloData,
  type GameState,
} from '../sim';
import { useJogo } from '../store';
import { Confirmar } from './Dialogo';
import { formatarDecimal, formatarKm, formatarMoeda, formatarNumero, formatarPct } from './formato';
import { MapaBrasil } from './MapaBrasil';
import { nomeCarga, nomeCidade, nomeRota } from './rotulos';

export function Mapa() {
  const jogo = useJogo((s) => s.jogo)!;
  const agir = useJogo((s) => s.agir);
  const idCidade = useId();
  const [nova, setNova] = useState('');
  const [fechar, setFechar] = useState<string | null>(null);
  const filiais = jogo.filiais;
  const disponiveis = CIDADES.filter((c) => !filiais.some((f) => f.cidadeId === c.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const chuva = regioesComChuva(jogo);
  const semCaixa = jogo.caixa < FILIAIS.custoAbertura;
  const ultima = jogo.historico.at(-1);
  const contrib = ultima ? contribuicaoPorRota(ultima) : new Map<string, number>();
  const maxT = Math.max(1, ...jogo.rotas.map((r) => (r.ultima ? r.ultima.spotT + r.ultima.contratoT : 0)));
  const linhas = jogo.rotas.map((r) => ({
    de: r.origemId,
    para: r.destinoId,
    situacao: r.conjuntos.length === 0 ? ('parada' as const) : (contrib.get(r.id) ?? 0) >= 0 ? ('lucro' as const) : ('prejuizo' as const),
    peso: r.ultima ? (r.ultima.spotT + r.ultima.contratoT) / maxT : 0,
  }));

  return (
    <div className="grade-2">
      <h1 className="titulo-tela">Mapa e filiais</h1>
      <>
        <section className="cartao" aria-labelledby="mapa-titulo">
          <h2 id="mapa-titulo">Sua malha</h2>
          <MapaBrasil
            titulo={`Mapa com ${filiais.length} ${filiais.length === 1 ? 'unidade' : 'unidades'} e ${jogo.rotas.length} ${jogo.rotas.length === 1 ? 'rota' : 'rotas'}`}
            destaques={filiais.map((f) => f.cidadeId)}
            linhas={linhas}
            rivais={RIVAIS.map((r) => r.sedeId)}
          />
          <ul className="legenda-mapa" aria-label="Legenda do mapa">
            <li>
              <svg width="14" height="14" aria-hidden="true">
                <circle cx="7" cy="7" r="6" fill="#1d2228" />
              </svg>
              Suas unidades
            </li>
            <li>
              <svg width="24" height="10" aria-hidden="true">
                <line x1="2" y1="5" x2="22" y2="5" stroke="#2a64ad" strokeWidth="4" strokeLinecap="round" />
              </svg>
              Rota com ganho na última semana
            </li>
            <li>
              <svg width="24" height="10" aria-hidden="true">
                <line x1="2" y1="5" x2="22" y2="5" stroke="#b25a00" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 7" />
              </svg>
              Rota com perda
            </li>
            <li>
              <svg width="24" height="10" aria-hidden="true">
                <line x1="2" y1="5" x2="22" y2="5" stroke="#6b7280" strokeWidth="4" strokeDasharray="10 7" />
              </svg>
              Rota parada
            </li>
            <li>
              <svg width="14" height="14" aria-hidden="true">
                <path d="M7,0 l7,7 l-7,7 l-7,-7 Z" fill="#a11d1d" />
              </svg>
              Sede de rival
            </li>
          </ul>
          <p className="dica">A espessura da linha mostra as toneladas levadas na última semana.</p>
          {jogo.rotas.length > 0 && (
            <div className="rolagem" tabIndex={0} role="region" aria-label="Rotas no mapa">
              <table className="tabela-previsao tabela-rotas-mapa">
                <thead>
                  <tr>
                    <th scope="col">Rota</th>
                    <th scope="col">Toneladas</th>
                    <th scope="col">Contribuição</th>
                    <th scope="col">Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {jogo.rotas.map((r) => {
                    const c = contrib.get(r.id);
                    const situacao = [
                      r.conjuntos.length === 0 ? 'parada' : null,
                      jogo.ataques.some((a) => a.rotaId === r.id) ? 'sob ataque' : null,
                      chuva.has(cidade(r.origemId).regiao) || chuva.has(cidade(r.destinoId).regiao) ? 'chuva' : null,
                    ].filter(Boolean);
                    return (
                      <tr key={r.id}>
                        <th scope="row">
                          {nomeRota(r)}
                          <span className="dica"> · {nomeCarga(r.carga)}</span>
                        </th>
                        <td>{r.ultima ? formatarNumero(r.ultima.spotT + r.ultima.contratoT) : '—'}</td>
                        <td className={c !== undefined && c < 0 ? 'negativo' : ''}>{c !== undefined ? formatarMoeda(c) : '—'}</td>
                        <td>{situacao.length > 0 ? situacao.join(', ') : 'normal'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <ExplorarCidade jogo={jogo} />
        </section>

        <div className="pilha">
          <section className="cartao" aria-labelledby="filiais-titulo">
            <h2 id="filiais-titulo">Unidades</h2>
            <p className="dica">Estrutura das unidades: {formatarMoeda(custoSemanalFiliais(jogo))} por semana.</p>
            <ul className="lista-filiais">
              {filiais.map((f) => (
                <li key={f.cidadeId}>
                  <div>
                    <strong>{nomeCidade(f.cidadeId)}</strong> {f.sede ? '· sede' : `· filial desde ${rotuloData(f.abertaEm)}`}
                    <p className="dica">{formatarMoeda(f.sede ? FILIAIS.custoSemanalSede : FILIAIS.custoSemanal)} por semana</p>
                  </div>
                  {!f.sede && (
                    <button type="button" className="botao-secundario pequeno" onClick={() => setFechar(f.cidadeId)}>
                      Fechar <span className="sr-only">filial de {nomeCidade(f.cidadeId)}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="cartao" aria-labelledby="rivais-titulo">
            <h2 id="rivais-titulo">Rivais</h2>
            <ul className="lista-rivais">
              {RIVAIS.map((r) => {
                const ataques = jogo.ataques.filter((a) => a.rivalId === r.id);
                return (
                  <li key={r.id}>
                    <strong>{r.nome}</strong> · sede em {nomeCidade(r.sedeId)} · força {formatarDecimal(forcaRival(r, jogo.semana))}
                    <p className="dica">{r.perfil}</p>
                    {ataques.length > 0 && (
                      <p className="negativo">
                        Atacando: {ataques.map((a) => nomeRota(jogo.rotas.find((x) => x.id === a.rotaId)!)).join(', ')} (até{' '}
                        {rotuloData(Math.max(...ataques.map((a) => a.ate)))})
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="cartao" aria-labelledby="abrir-titulo">
            <h2 id="abrir-titulo">Abrir filial</h2>
            <p>
              Uma filial (centro de distribuição) libera rotas que partem a até {OPERACAO.raioFilialKm} km dela e traz {formatarPct(FILIAIS.bonusRetornoComFilial)} a
              mais de carga de retorno para quem chega nela.
            </p>
            <p className="dica">
              Abertura de {formatarMoeda(FILIAIS.custoAbertura)}, depois {formatarMoeda(FILIAIS.custoSemanal)} por semana. Fechar custa{' '}
              {formatarMoeda(FILIAIS.custoEncerramento)}.
            </p>
            <div className="campo">
              <label htmlFor={idCidade}>Cidade</label>
              <select id={idCidade} value={nova} onChange={(ev) => setNova(ev.target.value)}>
                <option value="">Escolha…</option>
                {disponiveis.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} ({c.uf})
                  </option>
                ))}
              </select>
            </div>
            {semCaixa && <p className="erro-campo">Caixa insuficiente para abrir uma filial.</p>}
            <button
              type="button"
              className="botao-principal"
              disabled={!nova || semCaixa}
              onClick={() => {
                agir((e) => abrirFilial(e, nova), `Filial aberta em ${nomeCidade(nova)}.`);
                setNova('');
              }}
            >
              Abrir filial
            </button>
          </section>
        </div>
      </>
      <Confirmar
        aberto={fechar !== null}
        titulo={fechar ? `Fechar a filial de ${nomeCidade(fechar)}?` : ''}
        confirmar="Fechar filial"
        perigo
        texto={
          <p>
            O encerramento custa {formatarMoeda(FILIAIS.custoEncerramento)}. Rotas que dependem dela continuam rodando, mas novas rotas na região deixam de ser
            possíveis.
          </p>
        }
        onConfirmar={() => {
          if (fechar) agir((e) => fecharFilial(e, fechar), `Filial de ${nomeCidade(fechar)} fechada.`);
          setFechar(null);
        }}
        onFechar={() => setFechar(null)}
      />
    </div>
  );
}

function ExplorarCidade({ jogo }: { jogo: GameState }) {
  const id = useId();
  const [sel, setSel] = useState('');
  const ordenadas = [...CIDADES].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const c = sel ? cidade(sel) : null;
  const sede = jogo.filiais.find((f) => f.sede);
  const rotas = c ? jogo.rotas.filter((r) => r.origemId === c.id || r.destinoId === c.id) : [];
  const forte = c ? rivalMaisForte(c.id, c.id, jogo.semana) : null;
  return (
    <div className="explorar">
      <h3>Explorar cidade</h3>
      <div className="campo">
        <label htmlFor={id}>Cidade para explorar</label>
        <select id={id} value={sel} onChange={(ev) => setSel(ev.target.value)}>
          <option value="">Escolha…</option>
          {ordenadas.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nome} ({x.uf})
            </option>
          ))}
        </select>
      </div>
      {c && (
        <dl className="ficha">
          <dt>Região</dt>
          <dd>{c.regiao}</dd>
          <dt>Gera carga</dt>
          <dd>{cargasDaOrigem(c.id).map(nomeCarga).join(', ') || 'nenhuma (só recebe)'}</dd>
          <dt>Distância da sede</dt>
          <dd>{sede ? formatarKm(distanciaKm(sede.cidadeId, c.id)) : '—'}</dd>
          <dt>Pode abrir rota</dt>
          <dd>{pertoDeFilial(jogo, c.id) ? 'sim, está no raio de uma unidade' : `não: fica a mais de ${OPERACAO.raioFilialKm} km das unidades`}</dd>
          <dt>Rival mais forte</dt>
          <dd>{forte?.nome}</dd>
          <dt>Suas rotas</dt>
          <dd>{rotas.length > 0 ? rotas.map(nomeRota).join('; ') : 'nenhuma'}</dd>
        </dl>
      )}
    </div>
  );
}
