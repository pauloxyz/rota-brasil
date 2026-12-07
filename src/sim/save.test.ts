import { criarPartida } from './criar';
import { desserializar, ErroSave, migrar, SAVE_VERSION, serializar, type Migracao } from './save';

const base = () => criarPartida({ nomeEmpresa: 'Transportes Teste', opcaoInicial: 'curitiba', semente: 1 });

describe('save', () => {
  it('ida e volta preserva o estado', () => {
    const e = base();
    expect(desserializar(serializar(e))).toEqual(e);
  });

  it('grava a versão atual no envelope', () => {
    const env = JSON.parse(serializar(base()));
    expect(env.versao).toBe(SAVE_VERSION);
    expect(env.jogo).toBe('rota-brasil');
  });

  it('aplica migrações em cadeia', () => {
    const migracoes: Record<number, Migracao> = {
      1: (e) => ({ ...e, a: 1 }),
      2: (e) => ({ ...e, b: (e.a as number) + 1 }),
    };
    expect(migrar(1, { x: 0 }, migracoes, 3)).toEqual({ x: 0, a: 1, b: 2 });
  });

  it('recusa versão futura, migração ausente e lixo', () => {
    expect(() => migrar(SAVE_VERSION + 1, {})).toThrow(ErroSave);
    expect(() => migrar(1, {}, {}, 2)).toThrow(/Não há migração/);
    expect(() => desserializar('{')).toThrow(/JSON/);
    expect(() => desserializar('{"jogo":"outro"}')).toThrow(/não é um save/);
    expect(() => desserializar('{"jogo":"rota-brasil","versao":1,"estado":{}}')).toThrow(/corrompido/);
  });
});

describe('criarPartida', () => {
  it('usa o caixa da dificuldade e cria a sede', () => {
    const e = criarPartida({ nomeEmpresa: '  Expresso Sul  ', opcaoInicial: 'sao-paulo', semente: 5 });
    expect(e.empresa.nome).toBe('Expresso Sul');
    expect(e.empresa.dificuldade).toBe('facil');
    expect(e.caixa).toBeGreaterThan(0);
    expect(e.filiais).toEqual([{ cidadeId: 'sao-paulo', abertaEm: 0, sede: true }]);
  });

  it('recusa nome curto', () => {
    expect(() => criarPartida({ nomeEmpresa: 'A', opcaoInicial: 'recife', semente: 1 })).toThrow();
  });
});

describe('migração v1 → v2', () => {
  // Save real gravado pela versão da etapa 1.
  const SAVE_V1 =
    '{"jogo":"rota-brasil","versao":1,"salvoEm":"2026-12-06T23:18:00.000Z","estado":{"semente":2026,"rng":2026,"semana":0,"empresa":{"nome":"Transportes Serra Azul","opcaoInicial":"rio-verde","dificuldade":"dificil"},"caixa":260000,"filiais":[{"cidadeId":"rio-verde","abertaEm":0,"sede":true}]}}';

  it('carrega o save antigo e entrega a frota inicial', () => {
    const e = desserializar(SAVE_V1);
    expect(e.empresa.nome).toBe('Transportes Serra Azul');
    expect(e.caixa).toBe(260000);
    expect(e.frota.map((v) => v.tipo)).toEqual(['cavalo', 'carreta']);
    expect(e.historico).toEqual([]);
    expect(desserializar(serializar(e))).toEqual(e);
  });
});

describe('migração v2 → v3', () => {
  it('acrescenta rotas, contratos e ofertas vazios', () => {
    const e = criarPartida({ nomeEmpresa: 'Antiga', opcaoInicial: 'recife', semente: 4 });
    const { rotas: _r, contratos: _c, ofertas: _o, veiculosAdquiridos: _n, ...resto } = e;
    const v2 = { ...resto, frota: resto.frota.map(({ numero: _x, ...v }) => v) };
    const texto = JSON.stringify({ jogo: 'rota-brasil', versao: 2, salvoEm: '2026-12-06T23:30:00.000Z', estado: v2 });
    const m = desserializar(texto);
    expect(m.rotas).toEqual([]);
    expect(m.contratos).toEqual([]);
    expect(m.ofertas).toEqual([]);
    expect(m.frota).toEqual(e.frota);
    expect(m.veiculosAdquiridos).toBe(2);
  });
});
