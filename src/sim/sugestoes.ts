import { IMPLEMENTO_PADRAO, SUGESTOES, type TipoCarga } from './balance';
import { CIDADES } from './data/cidades';
import type { Conjunto } from './frota';
import { cargasDaOrigem } from './mercado';
import { aceitaCarga, contextoRota, pertoDeFilial, preverRota, validarNovaRota, type Previsao } from './rotas';
import type { GameState } from './tipos';

export interface RotaSugerida {
  origemId: string;
  destinoId: string;
  carga: TipoCarga;
  previsao: Previsao;
  /** Mistura do lucro de agora com o da rota madura (ver SUGESTOES). */
  nota: number;
}

export const notaSugestao = (agora: number, madura: number) => SUGESTOES.pesoAgora * agora + (1 - SUGESTOES.pesoAgora) * madura;

/**
 * Todas as rotas novas que o conjunto pode abrir a partir das filiais, com a previsão de cada uma.
 * Com `soCargaPrincipal`, implementos que aceitam carga seca só entram nela se forem o padrão (poupa tempo dos robôs).
 */
export function rotasNovasPossiveis(e: GameState, c: Conjunto, soCargaPrincipal = false): RotaSugerida[] {
  const r: RotaSugerida[] = [];
  for (const o of CIDADES) {
    if (!pertoDeFilial(e, o.id)) continue;
    for (const carga of cargasDaOrigem(o.id)) {
      if (!aceitaCarga(c.implemento, carga)) continue;
      if (soCargaPrincipal && carga === 'seca' && c.implemento.tipo !== IMPLEMENTO_PADRAO.seca) continue;
      for (const d of CIDADES) {
        if (validarNovaRota(e, o.id, d.id, carga)) continue;
        const previsao = preverRota({ ...contextoRota(e, o.id, d.id), origemId: o.id, destinoId: d.id, carga, semana: e.semana, dificuldade: e.empresa.dificuldade, maturidade: 0, conjuntos: [c] });
        r.push({ origemId: o.id, destinoId: d.id, carga, previsao, nota: notaSugestao(previsao.agora.lucro, previsao.madura.lucro) });
      }
    }
  }
  return r;
}

/** As melhores rotas novas para o conjunto, pela nota. */
export function melhoresRotasNovas(e: GameState, c: Conjunto, quantas: number = SUGESTOES.quantas): RotaSugerida[] {
  return rotasNovasPossiveis(e, c)
    .sort((a, b) => b.nota - a.nota)
    .slice(0, quantas);
}
