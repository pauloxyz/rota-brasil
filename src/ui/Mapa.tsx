import { useId, useState } from 'react';
import {
  abrirFilial,
  CIDADES,
  cidade,
  custoSemanalFiliais,
  fecharFilial,
  FILIAIS,
  OPERACAO,
  forcaRival,
  regioesComChuva,
  RIVAIS,
  rotuloData,
} from '../sim';
import { useJogo } from '../store';
import { Confirmar } from './Dialogo';
import { formatarDecimal, formatarMoeda, formatarPct } from './formato';
import { MapaBrasil } from './MapaBrasil';
import { nomeCidade, nomeRota } from './rotulos';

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

  return (
    <div className="grade-2">
      <h1 className="titulo-tela">Mapa e filiais</h1>
      <>
        <section className="cartao" aria-labelledby="mapa-titulo">
          <h2 id="mapa-titulo">Sua malha</h2>
          <MapaBrasil
            titulo={`Mapa com ${filiais.length} ${filiais.length === 1 ? 'unidade' : 'unidades'} e ${jogo.rotas.length} ${jogo.rotas.length === 1 ? 'rota' : 'rotas'}`}
            destaques={filiais.map((f) => f.cidadeId)}
            linhas={jogo.rotas.map((r) => ({ de: r.origemId, para: r.destinoId, ativa: r.conjuntos.length > 0 }))}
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
              <svg width="22" height="10" aria-hidden="true">
                <line x1="1" y1="5" x2="21" y2="5" stroke="#1d2228" strokeWidth="3" />
              </svg>
              Rotas
            </li>
            <li>
              <svg width="14" height="14" aria-hidden="true">
                <path d="M7,0 l7,7 l-7,7 l-7,-7 Z" fill="#a11d1d" />
              </svg>
              Sede de rival
            </li>
          </ul>
          {jogo.rotas.length > 0 && (
            <ul className="lista-simples">
              {jogo.rotas.map((r) => (
                <li key={r.id}>
                  {nomeRota(r)}
                  {r.conjuntos.length === 0 && <span className="ocioso"> (parada)</span>}
                  {jogo.ataques.some((a) => a.rotaId === r.id) && <span className="negativo"> · sob ataque</span>}
                  {chuva.has(cidade(r.origemId).regiao) || chuva.has(cidade(r.destinoId).regiao) ? <span className="ocioso"> · chuva</span> : null}
                </li>
              ))}
            </ul>
          )}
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
