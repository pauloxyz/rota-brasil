import { useId, useState, type FormEvent } from 'react';
import {
  cidade,
  DIFICULDADES,
  OPCOES_INICIAIS,
  PERSONALIZACAO,
  seedFromText,
  validarInicio,
  validarNomeEmpresa,
  NOME_EMPRESA_MAX,
  type InicioPersonalizado,
  type OpcaoInicialId,
} from '../sim';
import { useJogo } from '../store';
import { formatarMoeda } from './formato';
import { MapaBrasil } from './MapaBrasil';

function lerReais(texto: string): number {
  const digitos = texto.replace(/\D/g, '');
  return digitos === '' ? Number.NaN : Number(digitos);
}

function sementeAleatoria(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] ?? 1;
}

export function CriarEmpresa() {
  const novaPartida = useJogo((s) => s.novaPartida);
  const erroCarregamento = useJogo((s) => s.erroCarregamento);
  const [nome, setNome] = useState('');
  const [opcao, setOpcao] = useState<OpcaoInicialId>('curitiba');
  const [semente, setSemente] = useState('');
  const [tocado, setTocado] = useState(false);
  const idNome = useId();
  const idErro = useId();
  const idSemente = useId();
  const idCaixa = useId();
  const idConjuntos = useId();
  const [personalizar, setPersonalizar] = useState(false);
  const [caixaTexto, setCaixaTexto] = useState('');
  const [conjuntosTexto, setConjuntosTexto] = useState('1');
  const [frotaNova, setFrotaNova] = useState(false);

  const erroNome = validarNomeEmpresa(nome);
  const cidadeEscolhida = cidade(OPCOES_INICIAIS.find((o) => o.id === opcao)?.cidadeId ?? 'curitiba');
  const mostrarErro = tocado && erroNome;
  const difEscolhida = DIFICULDADES[OPCOES_INICIAIS.find((o) => o.id === opcao)?.dificuldade ?? 'normal'];
  const inicio: InicioPersonalizado | null = personalizar
    ? { caixa: caixaTexto.trim() === '' ? difEscolhida.caixaInicial : lerReais(caixaTexto), conjuntos: Number(conjuntosTexto), frotaNova }
    : null;
  const errosInicio = inicio ? validarInicio(inicio) : {};

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTocado(true);
    if (erroNome) {
      document.getElementById(idNome)?.focus();
      return;
    }
    if (errosInicio.caixa || errosInicio.conjuntos) {
      document.getElementById(errosInicio.caixa ? idCaixa : idConjuntos)?.focus();
      return;
    }
    const s = semente.trim();
    novaPartida({
      nomeEmpresa: nome,
      opcaoInicial: opcao,
      semente: s === '' ? sementeAleatoria() : /^\d+$/.test(s) ? Number(s) >>> 0 : seedFromText(s),
      inicio,
    });
  }

  return (
    <div className="pagina-criacao">
      <header className="topo">
        <p className="marca" aria-hidden="true">
          ROTA <span>BRASIL</span>
        </p>
        <p className="marca-sub">Gestão de transportadora rodoviária de cargas</p>
      </header>
      <main className="criacao">
        <div className="criacao-form">
          <h1>Funde sua transportadora</h1>
          <p className="lead">
            Você começa com um caminhão, um pouco de caixa e uma filial. A meta: virar uma transportadora nacional.
          </p>
          {erroCarregamento && (
            <p className="alerta" role="alert">
              Não foi possível carregar o jogo salvo: {erroCarregamento} Comece uma nova empresa.
            </p>
          )}
          <form onSubmit={enviar} noValidate>
            <div className="campo">
              <label htmlFor={idNome}>Nome da empresa</label>
              <input
                id={idNome}
                value={nome}
                maxLength={NOME_EMPRESA_MAX}
                autoComplete="organization"
                aria-invalid={mostrarErro ? true : undefined}
                aria-describedby={mostrarErro ? idErro : undefined}
                onChange={(e) => setNome(e.target.value)}
                onBlur={() => setTocado(true)}
                placeholder="Ex.: Transportes Serra Azul"
              />
              {mostrarErro && (
                <p id={idErro} className="erro-campo">
                  {erroNome}
                </p>
              )}
            </div>

            <fieldset className="opcoes">
              <legend>Filial inicial</legend>
              <p className="dica">A cidade da sede define a dificuldade: demanda, rivais, pedágio e caixa inicial.</p>
              {OPCOES_INICIAIS.map((o) => {
                const c = cidade(o.cidadeId);
                const dif = DIFICULDADES[o.dificuldade];
                return (
                  <label key={o.id} className={`opcao ${opcao === o.id ? 'marcada' : ''}`}>
                    <input type="radio" name="filial" value={o.id} checked={opcao === o.id} onChange={() => setOpcao(o.id)} />
                    <span className="opcao-corpo">
                      <span className="opcao-titulo">
                        <strong>
                          {c.nome} ({c.uf})
                        </strong>
                        <span className={`selo selo-${o.dificuldade}`}>{dif.rotulo}</span>
                      </span>
                      <span className="opcao-resumo">{o.resumo}</span>
                      <span className="opcao-explicacao">{o.explicacao}</span>
                      <span className="opcao-caixa">Caixa inicial: {formatarMoeda(dif.caixaInicial)}</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>

            <fieldset className="opcoes inicio">
              <legend>Valores iniciais</legend>
              <label className={`opcao ${!personalizar ? 'marcada' : ''}`}>
                <input type="radio" name="inicio" checked={!personalizar} onChange={() => setPersonalizar(false)} />
                <span className="opcao-corpo">
                  <span className="opcao-titulo">
                    <strong>Padrão da filial</strong>
                  </span>
                  <span className="opcao-resumo">
                    {formatarMoeda(difEscolhida.caixaInicial)} em caixa e um conjunto usado, já quitado.
                  </span>
                </span>
              </label>
              <label className={`opcao ${personalizar ? 'marcada' : ''}`}>
                <input type="radio" name="inicio" checked={personalizar} onChange={() => setPersonalizar(true)} />
                <span className="opcao-corpo">
                  <span className="opcao-titulo">
                    <strong>Personalizado</strong>
                  </span>
                  <span className="opcao-resumo">Escolha o caixa, quantos conjuntos e se a frota é nova ou usada.</span>
                </span>
              </label>
              {personalizar && (
                <div className="inicio-campos">
                  <div className="campo">
                    <label htmlFor={idCaixa}>Caixa inicial (R$)</label>
                    <input
                      id={idCaixa}
                      inputMode="numeric"
                      value={caixaTexto}
                      placeholder={difEscolhida.caixaInicial.toLocaleString('pt-BR')}
                      aria-invalid={tocado && errosInicio.caixa ? true : undefined}
                      aria-describedby={`${idCaixa}-dica`}
                      onChange={(e) => setCaixaTexto(e.target.value)}
                      onBlur={() => {
                        const v = lerReais(caixaTexto);
                        if (Number.isFinite(v)) setCaixaTexto(v.toLocaleString('pt-BR'));
                      }}
                    />
                    <p id={`${idCaixa}-dica`} className={tocado && errosInicio.caixa ? 'erro-campo' : 'dica'}>
                      {tocado && errosInicio.caixa
                        ? errosInicio.caixa
                        : `De ${formatarMoeda(PERSONALIZACAO.caixaMin)} a ${formatarMoeda(PERSONALIZACAO.caixaMax)}. Vazio usa o padrão da filial.`}
                    </p>
                  </div>
                  <div className="campo">
                    <label htmlFor={idConjuntos}>Conjuntos iniciais</label>
                    <input
                      id={idConjuntos}
                      type="number"
                      min={PERSONALIZACAO.conjuntosMin}
                      max={PERSONALIZACAO.conjuntosMax}
                      step={1}
                      value={conjuntosTexto}
                      aria-invalid={tocado && errosInicio.conjuntos ? true : undefined}
                      aria-describedby={`${idConjuntos}-dica`}
                      onChange={(e) => setConjuntosTexto(e.target.value)}
                    />
                    <p id={`${idConjuntos}-dica`} className={tocado && errosInicio.conjuntos ? 'erro-campo' : 'dica'}>
                      {tocado && errosInicio.conjuntos
                        ? errosInicio.conjuntos
                        : 'Cavalo + carreta, quitados, cada um com um motorista experiente.'}
                    </p>
                  </div>
                  <div className="campo">
                    <span className="rotulo-grupo" id={`${idConjuntos}-frota`}>
                      Estado da frota
                    </span>
                    <div className="segmentado" role="radiogroup" aria-labelledby={`${idConjuntos}-frota`}>
                      <label>
                        <input type="radio" name="frota" checked={!frotaNova} onChange={() => setFrotaNova(false)} /> Usada (3–4 anos)
                      </label>
                      <label>
                        <input type="radio" name="frota" checked={frotaNova} onChange={() => setFrotaNova(true)} /> Nova (0 km)
                      </label>
                    </div>
                  </div>
                  <p className="dica">A dificuldade da filial (demanda, rivais e juros) continua valendo. O Painel mostra que o começo foi personalizado.</p>
                </div>
              )}
            </fieldset>

            <details className="avancado">
              <summary>Opções avançadas</summary>
              <div className="campo">
                <label htmlFor={idSemente}>Semente da partida (opcional)</label>
                <input id={idSemente} value={semente} onChange={(e) => setSemente(e.target.value)} placeholder="Deixe vazio para sortear" />
                <p className="dica">A mesma semente e as mesmas decisões produzem a mesma partida.</p>
              </div>
            </details>

            <button type="submit" className="botao-principal">
              Fundar empresa
            </button>
          </form>
        </div>
        <aside className="criacao-mapa" aria-label="Mapa das filiais iniciais">
          <MapaBrasil
            titulo={`Mapa do Brasil com as filiais iniciais; selecionada: ${cidadeEscolhida.nome}`}
            destaques={OPCOES_INICIAIS.map((o) => o.cidadeId)}
            selecionada={cidadeEscolhida.id}
          />
        </aside>
      </main>
    </div>
  );
}
