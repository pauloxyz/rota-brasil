import { useId, useState } from 'react';
import {
  contratar,
  custoDemissao,
  custoSemanalSalario,
  custoTerceirizado,
  darAumento,
  demitir,
  designarMotorista,
  experiencia,
  JORNADAS,
  montarConjuntos,
  PESSOAS,
  rotaDoCavalo,
  rotatividadeAnual,
  treinar,
  vagasDescobertas,
  type GameState,
  type Jornada,
  type Motorista,
} from '../sim';
import { useJogo } from '../store';
import { Confirmar } from './Dialogo';
import { formatarIdade, formatarMoeda, formatarPct, rotuloVeiculo } from './formato';
import { nomeRota } from './rotulos';
import { textoValidade } from './Rotas';

const ORDEM_JORNADAS: Jornada[] = ['padrao', 'estendida', 'dupla', 'irregular'];

export function Pessoas({ jogo }: { jogo: GameState }) {
  const agir = useJogo((s) => s.agir);
  const [demitindo, setDemitindo] = useState<Motorista | null>(null);
  const folha = jogo.motoristas.reduce((s, m) => s + custoSemanalSalario(m.salarioMensal), 0);
  const semCaminhao = jogo.motoristas.filter((m) => !m.cavaloId).length;
  const descobertas = vagasDescobertas(jogo);

  return (
    <div className="pilha">
      <h1 className="titulo-tela">Pessoas</h1>
      <dl className="indicadores">
        <div>
          <dt>Motoristas</dt>
          <dd>{jogo.motoristas.length}</dd>
        </div>
        <div>
          <dt>Sem caminhão</dt>
          <dd>{semCaminhao}</dd>
        </div>
        <div>
          <dt>Vagas com terceirizado</dt>
          <dd className={descobertas > 0 ? 'negativo' : ''}>{descobertas}</dd>
        </div>
        <div>
          <dt>Folha semanal (com encargos)</dt>
          <dd>{formatarMoeda(folha)}</dd>
        </div>
        <div>
          <dt>Rotatividade (12 meses)</dt>
          <dd>{formatarPct(rotatividadeAnual(jogo))}</dd>
        </div>
      </dl>

      {descobertas > 0 && (
        <p className="alerta-suave">
          {descobertas === 1 ? '1 vaga está coberta' : `${descobertas} vagas estão cobertas`} por terceirizado, a {formatarMoeda(custoTerceirizado())} por semana
          cada. Contratar sai mais barato.
        </p>
      )}

      <section className="cartao" aria-labelledby="t-motoristas">
        <h2 id="t-motoristas">Motoristas ({jogo.motoristas.length})</h2>
        {jogo.motoristas.length === 0 && <p>Nenhum motorista na empresa. Contrate entre os candidatos abaixo.</p>}
        <ul className="lista-cartoes grade-cartoes">
          {jogo.motoristas.map((m) => (
            <CartaoMotorista key={m.id} jogo={jogo} m={m} onDemitir={() => setDemitindo(m)} />
          ))}
        </ul>
      </section>

      <section className="cartao" aria-labelledby="t-candidatos">
        <h2 id="t-candidatos">Candidatos ({jogo.candidatos.length})</h2>
        <p className="dica">
          Contratar custa {formatarMoeda(PESSOAS.custoContratacao)} (exames e integração). Salário de mercado: {formatarMoeda(PESSOAS.salarioBaseMensal)}/mês. Novos
          candidatos a cada {PESSOAS.intervaloCandidatosSemanas} semanas.
        </p>
        {jogo.candidatos.length === 0 ? (
          <p>Nenhum candidato agora.</p>
        ) : (
          <ul className="lista-cartoes grade-cartoes">
            {jogo.candidatos.map((c) => (
              <li key={c.id}>
                <h3>{c.nome}</h3>
                <dl className="ficha">
                  <dt>Experiência</dt>
                  <dd>{formatarPct(c.experiencia)}</dd>
                  <dt>Salário pedido</dt>
                  <dd>{formatarMoeda(c.salarioPedido)}/mês</dd>
                  <dt>Custo semanal</dt>
                  <dd>{formatarMoeda(custoSemanalSalario(c.salarioPedido))}</dd>
                  <dt>Disponível</dt>
                  <dd>{textoValidade(c.expiraEm - jogo.semana)}</dd>
                </dl>
                <button type="button" className="botao-principal pequeno" onClick={() => agir((e) => contratar(e, c.id), `Contratação concluída: ${c.nome}.`)}>
                  Contratar <span className="sr-only">{c.nome}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cartao" aria-labelledby="t-lei">
        <h2 id="t-lei">Lei do descanso e jornadas</h2>
        <p className="dica">
          A jornada é escolhida em cada rota, na aba Rotas. Pela Lei 13.103/2015 o motorista tem 8 h de jornada, até 2 h extras (4 h com acordo coletivo), 11 h de
          descanso a cada 24 h e pausa de 30 min a cada 5 h 30 dirigindo.
        </p>
        <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela comparativa das jornadas">
          <table className="tabela-previsao tabela-jornadas">
            <thead>
              <tr>
                <th scope="col">Jornada</th>
                <th scope="col">Horas rodando/semana</th>
                <th scope="col">Motoristas por caminhão</th>
                <th scope="col">Dentro da lei</th>
              </tr>
            </thead>
            <tbody>
              {ORDEM_JORNADAS.map((j) => (
                <tr key={j}>
                  <th scope="row">
                    <strong>{JORNADAS[j].nome}</strong>
                    <span className="descricao-jornada">{JORNADAS[j].descricao}</span>
                  </th>
                  <td>{JORNADAS[j].horasSemana} h</td>
                  <td>{JORNADAS[j].motoristas}</td>
                  <td className={JORNADAS[j].legal ? '' : 'negativo'}>{JORNADAS[j].legal ? 'Sim' : 'Não: multa de ' + formatarMoeda(PESSOAS.multaJornada)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Confirmar
        aberto={demitindo !== null}
        titulo={demitindo ? `Demitir ${demitindo.nome}?` : ''}
        texto={
          demitindo && (
            <p>
              Rescisão sem justa causa (aviso prévio e multa do FGTS): <strong>{formatarMoeda(custoDemissao(demitindo, jogo.semana))}</strong>. Se o caminhão estiver em
              rota, um terceirizado cobre a vaga.
            </p>
          )
        }
        confirmar="Demitir"
        perigo
        onFechar={() => setDemitindo(null)}
        onConfirmar={() => {
          if (demitindo) agir((e) => demitir(e, demitindo.id), `Desligamento concluído: ${demitindo.nome}.`);
          setDemitindo(null);
        }}
      />
    </div>
  );
}

function CartaoMotorista({ jogo, m, onDemitir }: { jogo: GameState; m: Motorista; onDemitir: () => void }) {
  const agir = useJogo((s) => s.agir);
  const idSel = useId();
  const idSat = useId();
  const cavalos = montarConjuntos(jogo.frota).conjuntos.map((c) => c.cavalo);
  const soltos = jogo.frota.filter((v) => v.tipo === 'cavalo' && !cavalos.includes(v));
  const rotaDe = rotaDoCavalo(jogo);
  const exp = experiencia(m, jogo.semana);
  const relacaoSalario = m.salarioMensal / PESSOAS.salarioBaseMensal - 1;
  return (
    <li>
      <h3>{m.nome}</h3>
      <dl className="ficha">
        <dt>Na empresa há</dt>
        <dd>{formatarIdade(jogo.semana - m.contratadoEm)}</dd>
        <dt>Experiência</dt>
        <dd>{formatarPct(exp)}</dd>
        <dt>Treinamento</dt>
        <dd>
          nível {m.nivelTreino} de {PESSOAS.nivelTreinoMaximo}
        </dd>
        <dt>Salário</dt>
        <dd>
          {formatarMoeda(m.salarioMensal)}/mês ({relacaoSalario >= 0 ? '+' : ''}
          {formatarPct(relacaoSalario)} do mercado)
        </dd>
      </dl>
      <div className="maturidade">
        <label htmlFor={idSat}>Satisfação {formatarPct(m.satisfacao)}</label>
        <meter id={idSat} min={0} max={1} low={0.45} high={0.7} optimum={1} value={m.satisfacao} />
      </div>
      <div className="acoplar">
        <label htmlFor={idSel}>Caminhão</label>
        <select
          id={idSel}
          value={m.cavaloId ?? ''}
          onChange={(ev) => agir((e) => designarMotorista(e, m.id, ev.target.value || null), `Remanejamento feito: ${m.nome}.`)}
        >
          <option value="">Sem caminhão</option>
          {[...cavalos, ...soltos].map((c) => {
            const rota = rotaDe.get(c.id);
            return (
              <option key={c.id} value={c.id}>
                {rotuloVeiculo(c)} {rota ? `— ${nomeRota(rota)}` : '— ocioso'}
              </option>
            );
          })}
        </select>
      </div>
      <div className="acoes-linha">
        <button
          type="button"
          className="botao-secundario pequeno"
          disabled={m.nivelTreino >= PESSOAS.nivelTreinoMaximo}
          onClick={() => agir((e) => treinar(e, m.id), `Treinamento concluído: ${m.nome}.`)}
        >
          Treinar ({formatarMoeda(PESSOAS.custoTreinamento)}) <span className="sr-only">{m.nome}</span>
        </button>
        <button type="button" className="botao-secundario pequeno" onClick={() => agir((e) => darAumento(e, m.id), `Aumento concedido: ${m.nome}.`)}>
          Aumento de {formatarPct(PESSOAS.aumentoSalarial)} <span className="sr-only">para {m.nome}</span>
        </button>
        <button type="button" className="botao-link perigo" onClick={onDemitir}>
          Demitir <span className="sr-only">{m.nome}</span>
        </button>
      </div>
    </li>
  );
}
