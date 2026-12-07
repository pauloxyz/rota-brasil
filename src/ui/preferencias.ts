import { useCallback, useEffect, useState } from 'react';

export const CHAVE_PREFERENCIAS = 'rota-brasil:preferencias';

/** Escolhas de exibição do jogador. Não fazem parte do save: não mudam a partida, só a tela. */
export interface Preferencias {
  /** Lista compacta na aba Rotas. null = ainda não escolheu, a tela decide pelo número de rotas. */
  rotasCompactas: boolean | null;
}

const PADRAO: Preferencias = { rotasCompactas: null };

function ler(): Preferencias {
  try {
    const texto = localStorage.getItem(CHAVE_PREFERENCIAS);
    if (!texto) return PADRAO;
    const bruto = JSON.parse(texto) as Record<string, unknown>;
    return { rotasCompactas: typeof bruto.rotasCompactas === 'boolean' ? bruto.rotasCompactas : null };
  } catch {
    // Armazenamento indisponível ou conteúdo estragado: vale o padrão.
    return PADRAO;
  }
}

function gravar(p: Preferencias) {
  try {
    localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(p));
  } catch {
    // Sem armazenamento, a escolha vale só nesta sessão.
  }
}

/** Lê e grava uma preferência de exibição, lembrada entre partidas. */
export function usePreferencias(): [Preferencias, <K extends keyof Preferencias>(chave: K, valor: Preferencias[K]) => void] {
  const [p, setP] = useState<Preferencias>(ler);
  const mudar = useCallback(<K extends keyof Preferencias>(chave: K, valor: Preferencias[K]) => {
    setP((atual) => ({ ...atual, [chave]: valor }));
  }, []);
  // Grava depois que o desenho vale: o atualizador do useState pode rodar duas vezes ou ser descartado.
  useEffect(() => gravar(p), [p]);
  return [p, mudar];
}
