import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = dirname(fileURLToPath(import.meta.url));

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : [];
  });
}

describe('arquitetura da simulação', () => {
  it('src/sim não importa React, Zustand nem a interface', () => {
    for (const f of arquivos(RAIZ)) {
      const src = readFileSync(f, 'utf8');
      expect(src, relative(RAIZ, f)).not.toMatch(/from ['"](react|react-dom|zustand)(\/|['"])/);
      expect(src, relative(RAIZ, f)).not.toMatch(/from ['"]\.\.\/(ui|store)/);
      expect(src, relative(RAIZ, f)).not.toMatch(/\bMath\.random\b|\bDate\.now\b/);
    }
  });

  it('números de balanceamento ficam só em balance.ts', () => {
    // Fora de balance.ts, data/ e rng.ts, só são aceitos 0, 1 e 2, ou linhas marcadas com "// fixo:".
    const isentos = ['balance.ts', 'rng.ts'];
    const violacoes: string[] = [];
    for (const f of arquivos(RAIZ)) {
      const rel = relative(RAIZ, f);
      if (isentos.includes(rel) || rel.startsWith('data')) continue;
      readFileSync(f, 'utf8').split('\n').forEach((linha, i) => {
        if (linha.includes('// fixo:') || /^\s*(\/\/|\*|\/\*)/.test(linha)) return;
        const semTexto = linha.replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""');
        const numeros = semTexto.match(/(?<![\w.])\d+(?:[._]\d+)*(?![\w])/g) ?? [];
        if (numeros.some((n) => !['0', '1', '2'].includes(n))) violacoes.push(`${rel}:${i + 1}: ${linha.trim()}`);
      });
    }
    expect(violacoes).toEqual([]);
  });
});
