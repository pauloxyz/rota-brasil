import { create } from 'zustand';
import { avancarSemana, criarPartida, resultadoDaSemana, desserializar, ErroSave, serializar, type ConfigNovaPartida, type GameState, type Resultado } from './sim';

export const CHAVE_SAVE = 'rota-brasil:save';

export type Tela = 'painel' | 'mapa' | 'frota' | 'rotas' | 'pessoas' | 'financas' | 'consultora' | 'semana';
export interface Aviso {
  tipo: 'ok' | 'erro';
  texto: string;
  /** Muda a cada aviso, para a região viva anunciar mesmo textos repetidos. */
  n: number;
}

interface Loja {
  jogo: GameState | null;
  erroCarregamento: string | null;
  tela: Tela;
  aviso: Aviso | null;
  novaPartida: (config: ConfigNovaPartida) => void;
  abandonarPartida: () => void;
  carregar: () => void;
  irPara: (tela: Tela) => void;
  /** Executa uma ação da simulação; devolve true se deu certo. */
  agir: (acao: (e: GameState) => Resultado, sucesso: string) => boolean;
  avancar: () => void;
}

function gravar(jogo: GameState | null) {
  try {
    if (jogo) localStorage.setItem(CHAVE_SAVE, serializar(jogo));
    else localStorage.removeItem(CHAVE_SAVE);
  } catch {
    // Armazenamento indisponível (modo privado, cota cheia): o jogo segue em memória.
  }
}

let contadorAviso = 0;
const aviso = (tipo: Aviso['tipo'], texto: string): Aviso => ({ tipo, texto, n: ++contadorAviso });

export const useJogo = create<Loja>((set, get) => ({
  jogo: null,
  erroCarregamento: null,
  tela: 'painel',
  aviso: null,
  novaPartida: (config) => {
    const jogo = criarPartida(config);
    gravar(jogo);
    set({ jogo, erroCarregamento: null, tela: 'painel', aviso: null });
  },
  abandonarPartida: () => {
    gravar(null);
    set({ jogo: null, erroCarregamento: null, aviso: null });
  },
  carregar: () => {
    let texto: string | null = null;
    try {
      texto = localStorage.getItem(CHAVE_SAVE);
    } catch {
      return;
    }
    if (!texto) return;
    try {
      set({ jogo: desserializar(texto), erroCarregamento: null });
    } catch (e) {
      const msg = e instanceof ErroSave ? e.message : 'Erro inesperado ao ler o save.';
      set({ jogo: null, erroCarregamento: msg });
    }
  },
  irPara: (tela) => set({ tela, aviso: null }),
  agir: (acao, sucesso) => {
    const { jogo } = get();
    if (!jogo) return false;
    const r = acao(jogo);
    if (!r.ok) {
      set({ aviso: aviso('erro', r.erro) });
      return false;
    }
    gravar(r.estado);
    set({ jogo: r.estado, aviso: aviso('ok', sucesso) });
    return true;
  },
  avancar: () => {
    const { jogo } = get();
    if (!jogo) return;
    const novo = avancarSemana(jogo);
    gravar(novo);
    const fechada = novo.historico.at(-1);
    const r = fechada ? resultadoDaSemana(fechada.lancamentos) : 0;
    const valor = `R$ ${Math.abs(Math.round(r)).toLocaleString('pt-BR')}`;
    set({ jogo: novo, aviso: aviso('ok', `Semana ${jogo.semana + 1} fechada: ${r >= 0 ? 'lucro' : 'prejuízo'} de ${valor}. Detalhes na aba Semana.`) });
  },
}));
