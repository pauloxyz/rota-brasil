import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  aberto: boolean;
  titulo: string;
  onFechar: () => void;
  children: ReactNode;
  /** Diálogo com tabela: mais largo, para as colunas caberem sem rolagem lateral. */
  largo?: boolean;
}

/** Diálogo modal nativo (<dialog>): foco preso, Esc fecha, fundo inerte. */
export function Dialogo({ aberto, titulo, onFechar, children, largo }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberto && !d.open) d.showModal();
    if (!aberto && d.open) d.close();
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      className={largo ? 'dialogo largo' : 'dialogo'}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        onFechar();
      }}
    >
      {aberto && (
        <>
          <div className="dialogo-topo">
            <h2 id={idTitulo}>{titulo}</h2>
            <button type="button" className="botao-fechar" onClick={onFechar} aria-label="Fechar">
              ×
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

interface ConfirmarProps {
  aberto: boolean;
  titulo: string;
  texto: ReactNode;
  confirmar: string;
  perigo?: boolean;
  onConfirmar: () => void;
  onFechar: () => void;
}

export function Confirmar({ aberto, titulo, texto, confirmar, perigo, onConfirmar, onFechar }: ConfirmarProps) {
  return (
    <Dialogo aberto={aberto} titulo={titulo} onFechar={onFechar}>
      <div className="dialogo-corpo">{texto}</div>
      <div className="dialogo-acoes">
        <button type="button" className="botao-secundario" onClick={onFechar}>
          Cancelar
        </button>
        <button type="button" className={perigo ? 'botao-perigo' : 'botao-principal'} onClick={onConfirmar}>
          {confirmar}
        </button>
      </div>
    </Dialogo>
  );
}
