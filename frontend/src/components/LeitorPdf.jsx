import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import api from '../services/api';

// pdf.js é carregado sob demanda (só quando alguém abre um PDF). O worker é servido pelo próprio app,
// então funciona com a CSP "script-src 'self'". O arquivo vem pela API autenticada e é lido da memória:
// não há iframe nem blob: URL, que a CSP bloquearia.
let pdfjsPromise;
const carregarPdfjs = () => pdfjsPromise ||= Promise.all([
  import('pdfjs-dist'),
  import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
]).then(([lib, worker]) => { lib.GlobalWorkerOptions.workerSrc = worker.default; return lib; });

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const MARGEM = 32; // folga lateral da área de leitura

// Busca sem diferenciar maiúsculas/acentos; cada caractere vira exatamente um caractere, então os índices continuam valendo no texto original.
const norm = s => Array.from(s).map(ch => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()[0] || ch).join('');
function posicoes(texto, termoNorm) {
  const base = norm(texto), out = [];
  for (let i = base.indexOf(termoNorm); i !== -1; i = base.indexOf(termoNorm, i + termoNorm.length)) out.push(i);
  return out;
}
// Marca as ocorrências do termo na camada de texto da página; devolve a marca "atual" (se houver).
function aplicarDestaque(container, termo, atualIdx) {
  const t = termo ? norm(termo) : '';
  let contador = 0, marcaAtual = null;
  for (const span of container.querySelectorAll('span:not(.markedContent)')) {
    const original = span.dataset.t ?? (span.dataset.t = span.textContent);
    const pos = t ? posicoes(original, t) : [];
    if (!pos.length) { if (span.querySelector('mark')) span.textContent = original; continue; }
    const frag = document.createDocumentFragment();
    let ult = 0;
    for (const i of pos) {
      if (i > ult) frag.append(original.slice(ult, i));
      const m = document.createElement('mark');
      m.className = contador === atualIdx ? 'pdf-achado pdf-achado-atual' : 'pdf-achado';
      m.textContent = original.slice(i, i + t.length);
      if (contador === atualIdx) marcaAtual = m;
      contador++; ult = i + t.length; frag.append(m);
    }
    if (ult < original.length) frag.append(original.slice(ult));
    span.replaceChildren(frag);
  }
  return marcaAtual;
}

// Uma página: reserva o espaço desde o início e só desenha quando chega perto da tela.
function Pagina({ pdf, lib, numero, tamanho, escala, raiz, registrar, termo, atualNaPagina, foco }) {
  const caixa = useRef(null), canvas = useRef(null), texto = useRef(null);
  const [perto, setPerto] = useState(false);
  const [textoPronto, setTextoPronto] = useState(0);
  const largura = Math.floor(tamanho.w * escala), altura = Math.floor(tamanho.h * escala);

  useEffect(() => { registrar(numero, caixa.current); return () => registrar(numero, null); }, [numero, registrar]);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => setPerto(e.isIntersecting), { root: raiz.current, rootMargin: '800px 0px' });
    obs.observe(caixa.current);
    return () => obs.disconnect();
  }, [raiz]);

  useEffect(() => {
    const c = canvas.current;
    if (!perto) { c.width = 0; c.height = 0; texto.current?.replaceChildren(); return; } // libera memória das páginas distantes
    let tarefa, camada, cancelado = false;
    (async () => {
      try {
        const pg = await pdf.getPage(numero);
        if (cancelado) return;
        const dpr = window.devicePixelRatio || 1;
        const viewport = pg.getViewport({ scale: escala * dpr });
        c.width = Math.floor(viewport.width); c.height = Math.floor(viewport.height);
        tarefa = pg.render({ canvas: c, canvasContext: c.getContext('2d'), viewport });
        await tarefa.promise;
        // camada de texto (selecionar/copiar e destacar resultados da busca)
        const el = texto.current; if (!el || cancelado) return;
        el.replaceChildren(); el.style.setProperty('--total-scale-factor', String(escala));
        camada = new lib.TextLayer({ textContentSource: pg.streamTextContent(), container: el, viewport: pg.getViewport({ scale: escala }) });
        await camada.render();
        if (!cancelado) setTextoPronto(n => n + 1);
      } catch { /* render cancelado ao rolar/dar zoom */ }
    })();
    return () => { cancelado = true; tarefa?.cancel(); camada?.cancel(); };
  }, [perto, pdf, lib, numero, escala]);

  // destaca os resultados e leva o atual para o meio da tela
  useEffect(() => {
    if (!textoPronto || !texto.current) return;
    const marca = aplicarDestaque(texto.current, termo, atualNaPagina);
    if (marca && foco) marca.scrollIntoView({ block: 'center', inline: 'center' });
  }, [textoPronto, termo, atualNaPagina, foco]);

  return <div ref={caixa} className="pdf-pagina" data-pagina={numero} style={{ width: largura, height: altura }}><canvas ref={canvas} style={{ width: largura, height: altura }} /><div ref={texto} className="pdf-texto" /></div>;
}

// incorporado: sem janela própria nem título/Baixar/Fechar — usado dentro do card de visualização do documento.
export default function LeitorPdf({ nome, idDocumento, onBaixar, baixando, onFechar, incorporado = false }) {
  const dialog = useRef(null), corpo = useRef(null), paginas = useRef({}), razaoScroll = useRef(null);
  const [pdf, setPdf] = useState(null);
  const [lib, setLib] = useState(null);
  const [tamanhos, setTamanhos] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [campoPagina, setCampoPagina] = useState('1');
  const [zoom, setZoom] = useState(1); // 1 = ajustado à largura da janela
  const [largura, setLargura] = useState(0);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  useEffect(() => { if (!incorporado) dialog.current?.showModal(); corpo.current?.focus({ preventScroll: true }); }, [incorporado]); // foco na área de leitura: setas e PageUp/PageDown rolam o documento

  // baixa o PDF da API, abre no pdf.js e mede todas as páginas
  useEffect(() => {
    let cancelado = false, carga = null, doc = null;
    (async () => {
      try {
        const [{ data }, pdfjs] = await Promise.all([api.get(`/documentacoes/${idDocumento}/download`, { responseType: 'arraybuffer' }), carregarPdfjs()]);
        carga = pdfjs.getDocument({ data: new Uint8Array(data) }); // a "carga" é quem tem destroy(); o documento (PDFDocumentProxy) não
        doc = await carga.promise;
        const medidas = [];
        for (let n = 1; n <= doc.numPages; n++) { const v = (await doc.getPage(n)).getViewport({ scale: 1 }); medidas.push({ w: v.width, h: v.height }); }
        if (cancelado) { carga.destroy(); return; }
        setTamanhos(medidas); setLib(pdfjs); setPdf(doc);
      } catch { if (!cancelado) setErro('Não foi possível abrir este PDF. Tente novamente ou baixe o arquivo.'); }
      finally { if (!cancelado) setCarregando(false); }
    })();
    return () => { cancelado = true; carga?.destroy?.(); };
  }, [idDocumento]);

  useEffect(() => {
    const el = corpo.current; if (!el) return;
    const medir = () => setLargura(el.clientWidth);
    medir();
    const obs = new ResizeObserver(medir); obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const maiorLargura = tamanhos.reduce((m, t) => Math.max(m, t.w), 0);
  const escala = maiorLargura && largura ? Math.max(0.1, (largura - MARGEM) / maiorLargura) * zoom : 0;
  const total = tamanhos.length;
  const registrar = useRef((n, el) => { if (el) paginas.current[n] = el; else delete paginas.current[n]; }).current;

  // mantém o ponto do documento na tela ao mudar o zoom
  useLayoutEffect(() => {
    const el = corpo.current;
    if (el && razaoScroll.current != null) { el.scrollTop = razaoScroll.current * el.scrollHeight; razaoScroll.current = null; }
  }, [escala]);
  function mudarZoom(novo) {
    const el = corpo.current;
    if (el) razaoScroll.current = el.scrollTop / Math.max(1, el.scrollHeight);
    setZoom(novo);
  }
  const passoZoom = dir => { const i = ZOOMS.indexOf(zoom); mudarZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, i + dir))]); };

  // página atual = a que ocupa a parte de cima da área de leitura
  const quadro = useRef(0);
  function aoRolar() {
    cancelAnimationFrame(quadro.current);
    quadro.current = requestAnimationFrame(() => {
      const el = corpo.current; if (!el) return;
      const ref = el.scrollTop + el.clientHeight * 0.4;
      let atual = 1;
      for (let n = 1; n <= total; n++) { const p = paginas.current[n]; if (p && p.offsetTop + p.offsetHeight > ref) { atual = n; break; } atual = n; }
      setPagina(atual); setCampoPagina(String(atual));
    });
  }
  useEffect(() => () => cancelAnimationFrame(quadro.current), []);

  // ---- Busca (lupa / Ctrl+F)
  const campoBusca = useRef(null);
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [termo, setTermo] = useState('');
  const [textos, setTextos] = useState(null); // textos[n-1] = strings da página n
  const [atual, setAtual] = useState(0);      // índice global do resultado selecionado
  const [foco, setFoco] = useState(0);        // muda a cada navegação para rolar até o resultado
  useEffect(() => {
    if (!buscaAberta || !pdf || textos) return;
    let cancelado = false;
    (async () => {
      const out = [];
      for (let n = 1; n <= pdf.numPages; n++) { const c = await (await pdf.getPage(n)).getTextContent(); out.push(c.items.filter(i => typeof i.str === 'string').map(i => i.str)); }
      if (!cancelado) setTextos(out);
    })().catch(() => {});
    return () => { cancelado = true; };
  }, [buscaAberta, pdf, textos]);
  const termoNorm = termo ? norm(termo) : '';
  const achadosPorPagina = textos && termoNorm ? textos.map(itens => itens.reduce((soma, t) => soma + posicoes(t, termoNorm).length, 0)) : [];
  const totalAchados = achadosPorPagina.reduce((a, b) => a + b, 0);
  function localizar(i) { // índice global -> { pagina, dentro }
    let resto = i;
    for (let n = 0; n < achadosPorPagina.length; n++) { if (resto < achadosPorPagina[n]) return { pagina: n + 1, dentro: resto }; resto -= achadosPorPagina[n]; }
    return null;
  }
  const alvo = totalAchados ? localizar(Math.min(atual, totalAchados - 1)) : null;
  function irParaAchado(i) {
    if (!totalAchados) return;
    const novo = (i + totalAchados) % totalAchados;
    setAtual(novo); setFoco(f => f + 1);
    const loc = localizar(novo); if (loc) irPara(loc.pagina); // aproxima a página; o destaque centraliza o resultado quando ela desenhar
  }
  function abrirBusca() { setBuscaAberta(true); setTimeout(() => { campoBusca.current?.focus(); campoBusca.current?.select(); }, 0); }
  function fecharBusca() { setBuscaAberta(false); setTermo(''); corpo.current?.focus({ preventScroll: true }); }
  useEffect(() => { if (termoNorm && totalAchados) { setAtual(0); setFoco(f => f + 1); const loc = localizar(0); if (loc) irPara(loc.pagina); } }, [termoNorm, textos]); // eslint-disable-line react-hooks/exhaustive-deps
  function teclasLeitor(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); abrirBusca(); }
  }

  function irPara(n) {
    const p = paginas.current[Math.min(Math.max(1, n), total)];
    if (p && corpo.current) corpo.current.scrollTo({ top: p.offsetTop - 8 });
  }

  // dentro do card o foco pode estar fora da área do PDF: Ctrl+F continua abrindo a pesquisa do leitor
  const abrirBuscaRef = useRef(null); abrirBuscaRef.current = abrirBusca;
  useEffect(() => {
    if (!incorporado) return;
    const aoTeclar = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); abrirBuscaRef.current(); } };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [incorporado]);
  const Raiz = incorporado ? 'div' : 'dialog';
  return (
    <Raiz ref={dialog} className={incorporado ? 'pdf-leitor-embutido' : 'pdf-leitor'} aria-label={`Leitor de PDF: ${nome}`}
      onKeyDown={teclasLeitor}
      onCancel={incorporado ? undefined : e => { e.preventDefault(); if (buscaAberta) fecharBusca(); else onFechar(); }}
      onClick={incorporado ? undefined : e => { if (e.target === dialog.current) onFechar(); }}>
      <div className="pdf-leitor-barra">
        {incorporado ? <span className="pdf-leitor-titulo" /> : <strong className="pdf-leitor-titulo" title={nome}>{nome}</strong>}
        <div className="pdf-leitor-centro">
          <div className="pdf-leitor-controles" role="group" aria-label="Página">
            <input className="pdf-leitor-campo" type="text" inputMode="numeric" aria-label="Número da página" value={campoPagina} disabled={!pdf}
              onChange={e => setCampoPagina(e.target.value.replace(/\D/g, ''))}
              onBlur={() => setCampoPagina(String(pagina))}
              onKeyDown={e => { if (e.key === 'Enter') { irPara(parseInt(campoPagina, 10) || 1); e.currentTarget.blur(); } }} />
            <span className="pdf-leitor-total">/ {pdf ? total : '–'}</span>
          </div>
          <span className="pdf-leitor-sep" aria-hidden="true" />
          <div className="pdf-leitor-controles" role="group" aria-label="Zoom">
            <button type="button" className="pdf-leitor-btn" aria-label="Diminuir zoom" disabled={!pdf || zoom <= ZOOMS[0]} onClick={() => passoZoom(-1)}>−</button>
            <button type="button" className="pdf-leitor-zoom" aria-label="Ajustar à largura" disabled={!pdf} onClick={() => mudarZoom(1)}>{Math.round(zoom * 100)}%</button>
            <button type="button" className="pdf-leitor-btn" aria-label="Aumentar zoom" disabled={!pdf || zoom >= ZOOMS[ZOOMS.length - 1]} onClick={() => passoZoom(1)}>+</button>
          </div>
        </div>
        <div className="pdf-leitor-controles">
          <button type="button" className="pdf-leitor-btn" aria-label="Pesquisar no documento (Ctrl+F)" title="Pesquisar (Ctrl+F)" aria-pressed={buscaAberta} disabled={!pdf} onClick={() => (buscaAberta ? fecharBusca() : abrirBusca())}>
            <svg viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M784-120 532-372q-30 24-69 38t-83 14q-109 0-184.5-75.5T120-580q0-109 75.5-184.5T380-840q109 0 184.5 75.5T640-580q0 44-14 83t-38 69l252 252-56 56ZM380-400q75 0 127.5-52.5T560-580q0-75-52.5-127.5T380-760q-75 0-127.5 52.5T200-580q0 75 52.5 127.5T380-400Z" /></svg>
          </button>
          {!incorporado && <button type="button" className="pdf-leitor-btn pdf-leitor-baixar" disabled={baixando} onClick={onBaixar} title="Baixar">
            <svg viewBox="0 -960 960 960" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z" /></svg>
            <span>{baixando ? 'Baixando…' : 'Baixar'}</span>
          </button>}
          {!incorporado && <button type="button" className="pdf-leitor-btn" aria-label="Fechar leitor" onClick={onFechar}>✕</button>}
        </div>
      </div>
      {buscaAberta && <div className="pdf-busca" role="search">
        <input ref={campoBusca} className="pdf-busca-campo" type="text" placeholder="Pesquisar no documento" aria-label="Pesquisar no documento" value={termo} autoComplete="off" spellCheck={false}
          onChange={e => setTermo(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); fecharBusca(); } else if (e.key === 'Enter') { e.preventDefault(); irParaAchado(atual + (e.shiftKey ? -1 : 1)); } }} />
        <span className="pdf-busca-contagem" aria-live="polite">{!termo ? '' : !textos ? '…' : totalAchados ? `${Math.min(atual, totalAchados - 1) + 1}/${totalAchados}` : '0/0'}</span>
        <span className="pdf-leitor-sep" aria-hidden="true" />
        <button type="button" className="pdf-leitor-btn" aria-label="Resultado anterior" disabled={!totalAchados} onClick={() => irParaAchado(atual - 1)}>↑</button>
        <button type="button" className="pdf-leitor-btn" aria-label="Próximo resultado" disabled={!totalAchados} onClick={() => irParaAchado(atual + 1)}>↓</button>
        <button type="button" className="pdf-leitor-btn" aria-label="Fechar pesquisa" onClick={fecharBusca}>✕</button>
      </div>}
      <div className="pdf-leitor-corpo" ref={corpo} onScroll={aoRolar} tabIndex={0}>
        {carregando && <p className="pdf-leitor-msg" role="status">Carregando PDF…</p>}
        {erro && <div className="alert alert-erro pdf-leitor-erro" role="alert">{erro}</div>}
        {pdf && escala > 0 && <div className="pdf-paginas">{tamanhos.map((t, i) => <Pagina key={i + 1} pdf={pdf} lib={lib} numero={i + 1} tamanho={t} escala={escala} raiz={corpo} registrar={registrar} termo={termo} atualNaPagina={alvo && alvo.pagina === i + 1 ? alvo.dentro : -1} foco={foco} />)}</div>}
      </div>
    </Raiz>
  );
}
