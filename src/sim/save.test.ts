import { DIESEL } from './balance';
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
    const { rotas: _r, contratos: _c, ofertas: _o, veiculosAdquiridos: _n, motoristas: _m, candidatos: _ca, desligamentos: _d, noticias: _no, diesel: _di, eventos: _ev, ...resto } = e;
    const v2 = { ...resto, frota: resto.frota.map(({ numero: _x, ...v }) => v) };
    const texto = JSON.stringify({ jogo: 'rota-brasil', versao: 2, salvoEm: '2026-12-06T23:30:00.000Z', estado: v2 });
    const m = desserializar(texto);
    expect(m.rotas).toEqual([]);
    expect(m.contratos).toEqual([]);
    expect(m.ofertas).toEqual([]);
    expect(m.frota).toEqual(e.frota);
    expect(m.veiculosAdquiridos).toBe(2);
    expect(m.motoristas).toHaveLength(1);
  });
});

describe('migração v3 → v4', () => {
  it('cria um motorista por cavalo e jornada padrão nas rotas', () => {
    const e = criarPartida({ nomeEmpresa: 'V3', opcaoInicial: 'curitiba', semente: 8 });
    const { motoristas: _m, candidatos: _c, desligamentos: _d, noticias: _n, diesel: _di, eventos: _ev, ...resto } = e;
    const v3 = { ...resto, rotas: [{ id: 'r9', origemId: 'curitiba', destinoId: 'sao-paulo', carga: 'seca', criadaEm: 0, semanasOperacao: 3, conjuntos: [e.frota[0]!.id], ultima: null }] };
    const m = desserializar(JSON.stringify({ jogo: 'rota-brasil', versao: 3, salvoEm: '2026-12-07T10:00:00.000Z', estado: v3 }));
    expect(m.rotas[0]!.jornada).toBe('padrao');
    expect(m.motoristas).toHaveLength(1);
    expect(m.motoristas[0]!.cavaloId).toBe(e.frota[0]!.id);
    expect(m.noticias).toEqual([]);
  });
});

describe('migração v4 → v5', () => {
  it('acrescenta diesel, eventos e sobrepeso nas rotas', () => {
    const e = criarPartida({ nomeEmpresa: 'V4', opcaoInicial: 'curitiba', semente: 8 });
    const { diesel: _d, eventos: _e, ...v4 } = { ...e, rotas: [{ id: 'r9', origemId: 'curitiba', destinoId: 'sao-paulo', carga: 'seca', criadaEm: 0, semanasOperacao: 3, conjuntos: [], jornada: 'padrao', ultima: null }] };
    const m = desserializar(JSON.stringify({ jogo: 'rota-brasil', versao: 4, salvoEm: '2026-12-07T12:00:00.000Z', estado: v4 }));
    expect(m.diesel).toBe(DIESEL.precoBase);
    expect(m.eventos).toEqual([]);
    expect(m.rotas[0]!.sobrepeso).toBe(false);
  });
});

describe('migração v5 → v6', () => {
  it('acrescenta empréstimos, nível e situação financeira', () => {
    const e = criarPartida({ nomeEmpresa: 'V5', opcaoInicial: 'curitiba', semente: 8 });
    const { emprestimos: _a, nivel: _b, crise: _c, recuperacao: _d, encerrada: _f, ...v5 } = e;
    const m = desserializar(JSON.stringify({ jogo: 'rota-brasil', versao: 5, salvoEm: '2026-12-07T12:00:00.000Z', estado: v5 }));
    expect(m.emprestimos).toEqual([]);
    expect(m.nivel).toBe('regional');
    expect(m.crise).toBeNull();
    expect(m.recuperacao).toBeNull();
    expect(m.encerrada).toBeNull();
  });
});

describe('migração v6 → v7', () => {
  it('acrescenta ataques, defesa por rota e disputa nas ofertas', () => {
    const e = criarPartida({ nomeEmpresa: 'V6', opcaoInicial: 'curitiba', semente: 8 });
    const { ataques: _a, ...v6 } = {
      ...e,
      rotas: [{ id: 'r9', origemId: 'curitiba', destinoId: 'sao-paulo', carga: 'seca', criadaEm: 0, semanasOperacao: 3, conjuntos: [], jornada: 'padrao', sobrepeso: false, ultima: null }],
      ofertas: e.ofertas.map(({ disputadaPor: _d, renovacao: _r, ...o }) => o),
    };
    const m = desserializar(JSON.stringify({ jogo: 'rota-brasil', versao: 6, salvoEm: '2026-12-07T12:00:00.000Z', estado: v6 }));
    expect(m.ataques).toEqual([]);
    expect(m.rotas[0]).toMatchObject({ defesaPreco: false, protegidaAte: 0 });
    expect(m.ofertas.every((o) => o.disputadaPor === null && !o.renovacao)).toBe(true);
  });
});

describe('migração v7 → v8', () => {
  it('acrescenta alertas ignorados da consultora', () => {
    const { ignorados: _i, ...v7 } = criarPartida({ nomeEmpresa: 'V7', opcaoInicial: 'curitiba', semente: 8 });
    const m = desserializar(JSON.stringify({ jogo: 'rota-brasil', versao: 7, salvoEm: '2026-12-07T12:00:00.000Z', estado: v7 }));
    expect(m.ignorados).toEqual({});
  });
});

describe('migração v8 → v9', () => {
  it('marca partidas antigas como começo padrão', () => {
    const e = criarPartida({ nomeEmpresa: 'V8', opcaoInicial: 'curitiba', semente: 8 });
    const { inicio: _i, ...empresaV8 } = e.empresa;
    const m = desserializar(JSON.stringify({ jogo: 'rota-brasil', versao: 8, salvoEm: '2026-12-07T12:00:00.000Z', estado: { ...e, empresa: empresaV8 } }));
    expect(m.empresa.inicio).toBeNull();
    expect(m.empresa.nome).toBe('V8');
  });
});
