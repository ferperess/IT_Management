import { useEffect, useRef, useState } from 'react';

// Pop-up central para confirmar a conclusão de um chamado (aberto ao arrastar o card para "Concluído").
export default function ConfirmarConclusao({ onConfirmar, onCancelar }) {
  const dialog = useRef(null), trava = useRef(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => { const d = dialog.current; if (!d || d.open) return; try { d.showModal(); } catch { d.show(); } }, []);

  async function concluir() {
    if (trava.current) return;
    trava.current = true; setEnviando(true);
    try { await onConfirmar(); } finally { trava.current = false; setEnviando(false); }
  }
  const cancelar = () => { if (!trava.current) onCancelar(); };

  return (
    <dialog ref={dialog} className="ch-confirma" aria-labelledby="ch-confirma-texto"
      onCancel={e => { e.preventDefault(); cancelar(); }}
      onClick={e => { if (e.target === dialog.current) cancelar(); }}>
      <p id="ch-confirma-texto" className="ch-confirma-texto">Você tem certeza de que deseja concluir este chamado?</p>
      <div className="ch-confirma-acoes">
        <button type="button" className="btn btn-secondary" autoFocus disabled={enviando} onClick={cancelar}>Cancelar</button>
        <button type="button" className="btn ch-btn-concluir" disabled={enviando} onClick={concluir}>{enviando ? 'Concluindo…' : 'Concluir'}</button>
      </div>
    </dialog>
  );
}
