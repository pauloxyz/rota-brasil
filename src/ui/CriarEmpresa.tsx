import { useId, useState, type FormEvent } from 'react';
import { cidade, DIFICULDADES, OPCOES_INICIAIS, seedFromText, validarNomeEmpresa, NOME_EMPRESA_MAX, type OpcaoInicialId } from '../sim';
import { useJogo } from '../store';
import { formatarMoeda } from './formato';
import { MapaBrasil } from './MapaBrasil';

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

  const erroNome = validarNomeEmpresa(nome);
  const cidadeEscolhida = cidade(OPCOES_INICIAIS.find((o) => o.id === opcao)?.cidadeId ?? 'curitiba');
  const mostrarErro = tocado && erroNome;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTocado(true);
    if (erroNome) {
      document.getElementById(idNome)?.focus();
      return;
    }
    const s = semente.trim();
    novaPartida({
      nomeEmpresa: nome,
      opcaoInicial: opcao,
      semente: s === '' ? sementeAleatoria() : /^\d+$/.test(s) ? Number(s) >>> 0 : seedFromText(s),
    });
  }

  return (
    <div className="pagina-criacao">
      <header className="topo">
        <p className="marca" aria-hidden="true">
          ROTA <span>BRASIL</span>
        </p>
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
