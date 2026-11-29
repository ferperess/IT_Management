import { useState } from 'react';

// Campo com rótulo, igual ao usado nos filtros de Chamados.
export function CampoFiltro({ id, label, children }) {
  return <div className="form-group"><label htmlFor={id}>{label}</label>{children}</div>;
}

// Painel de filtros no padrão de Chamados: busca + filtros principais e, abaixo, "Mais opções de filtragem" (opcional).
// Em telas estreitas o painel fica recolhido atrás do botão "Filtros".
export default function PainelFiltros({ id, ativos = 0, principais, extras, descricaoExtras = '', resultados, onLimpar, aviso }) {
  const [aberto, setAberto] = useState(false);
  const [maisAberto, setMaisAberto] = useState(false);
  return <div className="pf">
    <button type="button" className="btn btn-secondary pf-toggle" aria-expanded={aberto} aria-controls={`${id}-painel`} onClick={() => setAberto(v => !v)}>
      {aberto ? 'Recolher filtros' : 'Filtros'}{ativos > 0 ? ` (${ativos} ativos)` : ''}
    </button>
    <div id={`${id}-painel`} className="pf-painel" data-open={aberto}>
      <div className="pf-grid">{principais}</div>
      {extras && <details className="pf-mais" onToggle={e => setMaisAberto(e.currentTarget.open)}>
        <summary aria-label={`${maisAberto ? 'Menos' : 'Mais'} opções de filtragem${descricaoExtras ? `: ${descricaoExtras}` : ''}`}>
          <span className="pf-mais-setas" aria-hidden="true"><svg viewBox="200 -880 560 800" focusable="false"><path d="M480-80 200-360l42-42 208 208v-306h60v306l208-208 42 42L480-80Zm-30-480v-140h60v140h-60Zm0-200v-120h60v120h-60Z" /></svg></span>
          <span className="pf-mais-texto-caixa"><span className="pf-mais-texto">{maisAberto ? 'Menos' : 'Mais'} opções de filtragem</span></span>
        </summary>
        <div className="pf-grid pf-extra">{extras}</div>
      </details>}
    </div>
    {aviso}
    <div className="pf-resultados">
      <p role="status">{resultados}</p>
      {ativos > 0 && <button type="button" className="pf-link" onClick={onLimpar}>Limpar filtros</button>}
    </div>
  </div>;
}
