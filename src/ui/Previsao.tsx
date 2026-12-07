import { useId } from 'react';
import type { Cenario, Previsao } from '../sim';
import { formatarMoeda, formatarNumero, formatarPct } from './formato';

const COLUNAS: { chave: keyof Previsao; rotulo: string }[] = [
  { chave: 'agora', rotulo: 'Agora' },
  { chave: 'madura', rotulo: 'Rota madura' },
  { chave: 'ataque', rotulo: 'Se um rival atacar' },
];

const LINHAS: { rotulo: string; valor: (c: Cenario) => number; tipo: 'moeda' | 't' | 'pct'; destaque?: boolean; sub?: boolean }[] = [
  { rotulo: 'Carga transportada (t)', valor: (c) => c.sim.spotT + c.sim.contratoT, tipo: 't' },
  { rotulo: 'Receita', valor: (c) => c.sim.receita, tipo: 'moeda', destaque: true },
  { rotulo: 'Diesel', valor: (c) => -c.sim.diesel, tipo: 'moeda', sub: true },
  { rotulo: 'Pedágio', valor: (c) => -c.sim.pedagio, tipo: 'moeda', sub: true },
  { rotulo: 'Manutenção e pneus', valor: (c) => -(c.sim.manutencao + c.sim.pneus), tipo: 'moeda', sub: true },
  { rotulo: 'Multa de contrato', valor: (c) => -c.sim.multa, tipo: 'moeda', sub: true },
  { rotulo: 'Motoristas', valor: (c) => -c.fixos.motoristas, tipo: 'moeda', sub: true },
  { rotulo: 'Estrutura', valor: (c) => -c.fixos.estrutura, tipo: 'moeda', sub: true },
  { rotulo: 'Seguro e depreciação', valor: (c) => -(c.fixos.seguro + c.fixos.depreciacao), tipo: 'moeda', sub: true },
  { rotulo: 'Juros e arrendamento', valor: (c) => -c.fixos.financiamento, tipo: 'moeda', sub: true },
  { rotulo: 'Riscos esperados (quebra, assalto, multas)', valor: (c) => -c.riscos, tipo: 'moeda', sub: true },
  { rotulo: 'Lucro semanal', valor: (c) => c.lucro, tipo: 'moeda', destaque: true },
  { rotulo: 'Margem', valor: (c) => c.margem, tipo: 'pct', destaque: true },
];

function formatar(v: number, tipo: 'moeda' | 't' | 'pct') {
  if (tipo === 't') return formatarNumero(v);
  if (tipo === 'pct') return formatarPct(v);
  return formatarMoeda(v);
}

export function TabelaPrevisao({ previsao, titulo }: { previsao: Previsao; titulo: string }) {
  const id = useId();
  return (
    <div className="bloco-previsao">
      <p id={id} className="titulo-previsao">
        {titulo}
      </p>
      <div className="rolagem" tabIndex={0} role="region" aria-labelledby={id}>
      <table className="tabela-previsao" aria-labelledby={id}>
        <thead>
          <tr>
            <th scope="col">Por semana</th>
            {COLUNAS.map((c) => (
              <th key={c.chave} scope="col">
                {c.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LINHAS.map((l) => (
            <tr key={l.rotulo} className={l.destaque ? 'linha-destaque' : l.sub ? 'linha-sub' : ''}>
              <th scope="row">{l.rotulo}</th>
              {COLUNAS.map((c) => {
                const v = l.valor(previsao[c.chave]);
                return (
                  <td key={c.chave} className={l.destaque && l.tipo !== 't' && v < 0 ? 'negativo' : ''}>
                    {formatar(v, l.tipo)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
