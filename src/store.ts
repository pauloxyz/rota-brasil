import { create } from 'zustand';
import { criarPartida, desserializar, ErroSave, serializar, type ConfigNovaPartida, type GameState } from './sim';

export const CHAVE_SAVE = 'rota-brasil:save';

interface Loja {
  jogo: GameState | null;
  erroCarregamento: string | null;
  novaPartida: (config: ConfigNovaPartida) => void;
  abandonarPartida: () => void;
  carregar: () => void;
}

function gravar(jogo: GameState | null) {
  try {
    if (jogo) localStorage.setItem(CHAVE_SAVE, serializar(jogo));
    else localStorage.removeItem(CHAVE_SAVE);
  } catch {
    // Armazenamento indisponível (modo privado, cota cheia): o jogo segue em memória.
  }
}

export const useJogo = create<Loja>((set) => ({
  jogo: null,
  erroCarregamento: null,
  novaPartida: (config) => {
    const jogo = criarPartida(config);
    gravar(jogo);
    set({ jogo, erroCarregamento: null });
  },
  abandonarPartida: () => {
    gravar(null);
    set({ jogo: null, erroCarregamento: null });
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
}));
