import { useLayoutEffect, useRef, useState } from 'react';

const Seta = () => <svg className="doc-abas-seta" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><polyline points="1.5,1.5 6,6 10.5,1.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const GAP = 6;

// Abas que cabem na linha + "Mais ▾" com as restantes num menu que abre ao passar o mouse (ou clicar/tocar).
export default function AbasCategoria({ abas, ativa, onSelecionar, rotulo }) {
  const caixa = useRef(null), medida = useRef(null);
  const [larguras, setLarguras] = useState([]);
  const [larguraMais, setLarguraMais] = useState(80);
  const [disponivel, setDisponivel] = useState(0);
  const [aberto, setAberto] = useState(false);
  const chave = abas.map(a => `${a.id}:${a.nome}:${a.total}`).join('|');

  // mede a largura real de cada aba (cópia invisível) e da largura disponível
  useLayoutEffect(() => {
    const el = medida.current; if (!el) return;
    setLarguras([...el.querySelectorAll('[data-aba]')].map(n => n.offsetWidth));
    setLarguraMais(el.querySelector('[data-mais]')?.offsetWidth || 80);
  }, [chave]);
  useLayoutEffect(() => {
    const el = caixa.current; if (!el) return;
    const medir = () => setDisponivel(el.clientWidth);
    medir(); const obs = new ResizeObserver(medir); obs.observe(el);
    return () => obs.disconnect();
  }, []);

  let quantas = abas.length;
  if (larguras.length === abas.length && disponivel) {
    const total = larguras.reduce((s, w) => s + w, 0) + GAP * (abas.length - 1);
    if (total > disponivel) {
      let soma = larguraMais; quantas = 0;
      for (let i = 0; i < abas.length; i++) { if (soma + larguras[i] + GAP > disponivel) break; soma += larguras[i] + GAP; quantas++; }
      quantas = Math.max(1, quantas);
    }
  }
  let visiveis = abas.slice(0, quantas), menu = abas.slice(quantas);
  const idxAtiva = abas.findIndex(a => a.id === ativa);
  if (menu.length && idxAtiva >= quantas) { // a aba ativa nunca fica escondida no menu
    const saiu = visiveis[visiveis.length - 1];
    visiveis = [...visiveis.slice(0, -1), abas[idxAtiva]];
    menu = [saiu, ...menu.filter(a => a.id !== ativa)];
  }
  const escolher = id => { onSelecionar(id); setAberto(false); };
  const rotuloAba = a => <>{a.nome} <span className="doc-aba-total">{a.total}</span></>;

  return (
    <div className="doc-abas" ref={caixa}>
      <div className="doc-abas-lista" role="tablist" aria-label={rotulo}>
        {visiveis.map(a => <button key={a.id} type="button" role="tab" id={`doc-aba-${a.id}`} aria-selected={ativa === a.id} className={`doc-aba${ativa === a.id ? ' doc-aba-ativa' : ''}`} onClick={() => escolher(a.id)}>{rotuloAba(a)}</button>)}
      </div>
      {menu.length > 0 && (
        <div className="doc-abas-mais" onMouseEnter={() => setAberto(true)} onMouseLeave={() => setAberto(false)} onKeyDown={e => { if (e.key === 'Escape') setAberto(false); }}>
          <button type="button" className="doc-aba doc-abas-mais-btn" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto(v => !v)}>Mais <Seta /></button>
          {aberto && <div className="doc-abas-menu" role="menu">
            {menu.map(a => <button key={a.id} type="button" role="menuitem" className="doc-abas-item" onClick={() => escolher(a.id)}><span>{a.nome}</span><span className="doc-aba-total">{a.total}</span></button>)}
          </div>}
        </div>
      )}
      <div className="doc-abas-medida" ref={medida} aria-hidden="true">
        {abas.map(a => <span key={a.id} data-aba className="doc-aba">{rotuloAba(a)}</span>)}
        <span data-mais className="doc-aba doc-abas-mais-btn">Mais <Seta /></span>
      </div>
    </div>
  );
}
