import { useId } from 'react';
import { CONSULTORA, diagnosticar, executarAcao, ignorarDiagnostico, type Diagnostico, type GameState } from '../sim';
import { useJogo } from '../store';
import { formatarMoeda } from './formato';

const GRAVIDADE = { alta: 'Urgente', media: 'Importante', baixa: 'Dica' } as const;

export function ItemDiagnostico({ d, nivelTitulo = 3 }: { d: Diagnostico; nivelTitulo?: 2 | 3 }) {
  const agir = useJogo((s) => s.agir);
  const irPara = useJogo((s) => s.irPara);
  const id = useId();
  const Titulo = nivelTitulo === 2 ? 'h2' : 'h3';
  const executar = () => {
    if (!d.acao) return;
    if (d.acao.tipo === 'ir') irPara(d.acao.tela);
    else agir((e) => executarAcao(e, d.acao!), `Feito: ${d.rotuloAcao.toLowerCase()}.`);
  };
  return (
    <li className={`diagnostico diagnostico-${d.gravidade}`}>
      <p className={`selo selo-gravidade-${d.gravidade}`}>{GRAVIDADE[d.gravidade]}</p>
      <Titulo id={id}>{d.titulo}</Titulo>
      <p>{d.causa}</p>
      {d.ganhoSemanal > 0 && <p className="dica">Ganho estimado: {formatarMoeda(d.ganhoSemanal)} por semana.</p>}
      <div className="acoes-linha">
        {d.acao && (
          <button type="button" className="botao-principal pequeno" onClick={executar}>
            {d.rotuloAcao}
          </button>
        )}
        <button type="button" className="botao-secundario pequeno" onClick={() => agir((e) => ignorarDiagnostico(e, d.chave), 'Alerta escondido por algumas semanas.')}>
          Ignorar por {CONSULTORA.ignorarSemanas} semanas <span className="sr-only">(alerta: {d.titulo})</span>
        </button>
      </div>
    </li>
  );
}

export function Consultora({ jogo }: { jogo: GameState }) {
  const lista = diagnosticar(jogo);
  return (
    <div className="pilha">
      <h1 className="titulo-tela">Consultora</h1>
      <section className="cartao" aria-labelledby="t-helena">
        <h2 id="t-helena">Helena Prado, consultora de transportes</h2>
        <p>
          Toda semana eu olho a previsão de cada rota, o caixa, a frota e a equipe. Quando algo dá prejuízo, eu testo as alternativas, aponto a causa e
          deixo a melhor ação a um clique.
        </p>
      </section>
      {lista.length === 0 ? (
        <p className="cartao">Nada a corrigir agora: todas as rotas pagam os custos e não há recurso parado.</p>
      ) : (
        <ul className="lista-diagnosticos" aria-label="Diagnósticos">
          {lista.map((d) => (
            <ItemDiagnostico key={d.chave} d={d} />
          ))}
        </ul>
      )}
    </div>
  );
}
