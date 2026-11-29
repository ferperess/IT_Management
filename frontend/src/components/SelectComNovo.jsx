import { useEffect, useRef, useState } from 'react';

const NOVO = '__novo__';

// <select> normal com a última opção "+ Novo…". Ao escolhê-la aparece um campo para digitar o nome;
// onCriar(nome) cadastra e devolve o valor da nova opção, que já fica selecionada.
// As opções existentes são passadas como children (<option>…).
export default function SelectComNovo({
  id, value, onChange, children, onCriar,
  rotuloNovo = 'Novo…', placeholderNovo = 'Nome', maxLength = 80,
  required = false, disabled = false,
}) {
  const [criando, setCriando] = useState(false);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const input = useRef(null);

  useEffect(() => { if (criando) input.current?.focus(); }, [criando]);
  // Impede salvar o formulário principal enquanto o cadastro rápido está aberto.
  useEffect(() => {
    input.current?.setCustomValidity(criando ? 'Clique em “Adicionar” ou “Cancelar” antes de continuar.' : '');
  }, [criando, texto]);

  function escolher(e) {
    if (e.target.value === NOVO) { setErro(''); setTexto(''); setCriando(true); }
    else onChange(e.target.value);
  }
  function cancelar() { setCriando(false); setTexto(''); setErro(''); }

  async function adicionar() {
    if (salvando) return;
    const nome = texto.trim().replace(/\s+/g, ' ');
    if (!nome) { setErro('Informe o nome.'); input.current?.focus(); return; }
    setSalvando(true); setErro('');
    try {
      const novoValor = await onCriar(nome);
      setCriando(false); setTexto('');
      onChange(String(novoValor));
    } catch (err) {
      setErro(err.response?.data?.erro || err.message || 'Não foi possível adicionar.');
      input.current?.focus();
    } finally { setSalvando(false); }
  }

  function teclas(e) {
    if (e.key === 'Enter') { e.preventDefault(); adicionar(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelar(); }
  }

  return <div className="select-novo">
    <select id={id} className="form-control" value={criando ? NOVO : value} onChange={escolher} required={required} disabled={disabled}>
      {children}
      <option value={NOVO}>+ {rotuloNovo}</option>
    </select>
    {criando && <div className="select-novo-linha" role="group" aria-label={rotuloNovo}>
      <input ref={input} className="form-control" value={texto} maxLength={maxLength} placeholder={placeholderNovo} aria-label={placeholderNovo} disabled={salvando} onChange={e => { setTexto(e.target.value); setErro(''); }} onKeyDown={teclas} />
      <button type="button" className="btn btn-primary btn-sm" onClick={adicionar} disabled={salvando || !texto.trim()}>{salvando ? 'Adicionando…' : 'Adicionar'}</button>
      <button type="button" className="btn btn-secondary btn-sm" onClick={cancelar} disabled={salvando}>Cancelar</button>
    </div>}
    {erro && <p className="select-novo-erro" role="alert">{erro}</p>}
  </div>;
}
