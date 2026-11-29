import { useEffect, useId, useRef, useState } from 'react';

const normalizar = texto => texto.toLocaleLowerCase('pt-BR');

// Modo "lista" (padrão): campo de filtro e caixas de seleção visíveis na própria página.
// Modo "dropdown": um botão que abre uma lista suspensa, com a caixa de seleção à esquerda de cada opção.
export default function SelecaoMultipla({ modo = 'lista', ...props }) {
  return modo === 'dropdown' ? <SelecaoMultiplaDropdown {...props} /> : <SelecaoMultiplaLista {...props} />;
}

function SelecaoMultiplaLista({ titulo, opcoes, selecionados = [], onChange, disabled = false }) {
  const [busca, setBusca] = useState('');
  const ids = selecionados.map(String);
  const visiveis = opcoes.filter(o => normalizar(o.label).includes(normalizar(busca)));
  return <fieldset className="multi-links" disabled={disabled}>
    <legend>{titulo}</legend>
    <label className="multi-search">Filtrar opções<input className="form-control" type="search" value={busca} onChange={e => setBusca(e.target.value)} /></label>
    <p>{ids.length} selecionado(s)</p>
    <div className="multi-options">
      {visiveis.map(o => <label key={o.id} className="multi-option"><input type="checkbox" checked={ids.includes(String(o.id))} disabled={o.disabled} onChange={e => onChange(e.target.checked ? [...ids, String(o.id)] : ids.filter(id => id !== String(o.id)))} /><span>{o.label}{o.disabled ? ' (somente consulta)' : ''}</span></label>)}
      {!visiveis.length && <p>Nenhuma opção disponível.</p>}
    </div>
  </fieldset>;
}

function SelecaoMultiplaDropdown({ titulo, opcoes, selecionados = [], onChange, disabled = false, placeholder = 'Selecione', resumoMultiplo = n => `${n} selecionados` }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const raiz = useRef(null);
  const botao = useRef(null);
  const campoBusca = useRef(null);
  const id = useId();
  const ids = selecionados.map(String);
  const visiveis = opcoes.filter(o => normalizar(o.label).includes(normalizar(busca)));
  const marcados = opcoes.filter(o => ids.includes(String(o.id)));
  const resumo = !marcados.length ? placeholder : marcados.length === 1 ? marcados[0].label : resumoMultiplo(marcados.length);

  useEffect(() => {
    if (!aberto) return undefined;
    campoBusca.current?.focus();
    const fora = e => { if (!raiz.current?.contains(e.target)) setAberto(false); };
    document.addEventListener('pointerdown', fora);
    return () => document.removeEventListener('pointerdown', fora);
  }, [aberto]);
  useEffect(() => { if (disabled) setAberto(false); }, [disabled]);

  function fechar() { setAberto(false); setBusca(''); botao.current?.focus(); }
  function teclas(e) {
    if (e.key === 'Escape' && aberto) { e.preventDefault(); e.stopPropagation(); fechar(); } // não fecha o painel de trás
  }
  const alternar = (opcaoId, marcado) => onChange(marcado ? [...ids, String(opcaoId)] : ids.filter(x => x !== String(opcaoId)));

  return <div className="multi-dropdown" ref={raiz} onKeyDown={teclas}>
    <label htmlFor={`${id}-botao`}>{titulo}</label>
    <button type="button" id={`${id}-botao`} ref={botao} className="form-control multi-trigger" aria-haspopup="true" aria-expanded={aberto} aria-controls={`${id}-painel`} disabled={disabled} onClick={() => setAberto(a => !a)}>
      <span className={marcados.length ? undefined : 'multi-placeholder'}>{resumo}</span>
      <span className="multi-chevron" aria-hidden="true" />
    </button>
    {aberto && <div id={`${id}-painel`} className="multi-panel" role="group" aria-label={titulo}>
      <input ref={campoBusca} className="form-control" type="search" placeholder="Buscar…" aria-label={`Buscar em ${titulo}`} value={busca} onChange={e => setBusca(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
      <div className="multi-panel-list">
        {visiveis.map(o => <label key={o.id} className="multi-panel-option"><input type="checkbox" checked={ids.includes(String(o.id))} disabled={o.disabled} onChange={e => alternar(o.id, e.target.checked)} /><span>{o.label}{o.disabled ? ' (somente consulta)' : ''}</span></label>)}
        {!visiveis.length && <p className="multi-panel-empty">Nenhuma opção encontrada.</p>}
      </div>
      <div className="multi-panel-footer">
        <span>{ids.length} selecionado(s)</span>
        {ids.length > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange([])}>Limpar</button>}
        <button type="button" className="btn btn-primary btn-sm" onClick={fechar}>Concluir</button>
      </div>
    </div>}
  </div>;
}
