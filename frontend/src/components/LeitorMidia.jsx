import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';
import LeitorPdf from './LeitorPdf';

// Abre imagens e vídeos do documento sem baixar. O arquivo vem pela API autenticada e é exibido
// por um blob: URL (a CSP libera blob: em img-src e media-src).
const Icone = ({ d, tam = 24 }) => <svg viewBox="0 -960 960 960" width={tam} height={tam} fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
const I = {
  play: 'M320-203v-560l440 280-440 280Zm60-280Zm0 171 269-171-269-171v342Z',
  pause: 'M525-200v-560h235v560H525Zm-325 0v-560h235v560H200Zm385-60h115v-440H585v440Zm-325 0h115v-440H260v440Zm0-440v440-440Zm325 0v440-440Z',
  volume: 'M560-131v-62q97-28 158.5-107.5T780-481q0-101-61-181T560-769v-62q124 28 202 125.5T840-481q0 127-78 224.5T560-131ZM120-360v-240h160l200-200v640L280-360H120Zm420 48v-337q55 17 87.5 64T660-480q0 57-33 104t-87 64ZM420-648 307-540H180v120h127l113 109v-337Zm-94 168Z',
  mudo: 'M813-56 681-188q-28 20-60.5 34.5T553-131v-62q23-7 44.5-15.5T638-231L473-397v237L273-360H113v-240h156L49-820l43-43 764 763-43 44Zm-36-232-43-43q20-34 29.5-71.92Q773-440.85 773-481q0-103.32-60-184.66T553-769v-62q124 28 202 125.5T833-481q0 51-14 100t-42 93ZM643-422l-90-90v-130q47 22 73.5 66t26.5 96q0 15-2.5 29.5T643-422ZM473-592 369-696l104-104v208Zm-60 286v-150l-84-84H173v120h126l114 114Zm-42-192Z',
  tela: 'M120-120v-193h60v133h133v60H120Zm527 0v-60h133v-133h60v193H647ZM120-647v-193h193v60H180v133h-60Zm660 0v-133H647v-60h193v193h-60Z',
  telaSair: 'M253-120v-133H120v-60h193v193h-60Zm394 0v-193h193v60H707v133h-60ZM120-647v-60h133v-133h60v193H120Zm527 0v-193h60v133h133v60H647Z',
  baixar: 'M480-320 280-520l56-58 104 104v-326h80v326l104-104 56 58-200 200ZM240-160q-33 0-56.5-23.5T160-240v-120h80v120h480v-120h80v120q0 33-23.5 56.5T720-160H240Z',
  zoomMais: 'M796-121 533-384q-30 26-69.96 40.5Q423.08-329 378-329q-108.16 0-183.08-75Q120-479 120-585t75-181q75-75 181.5-75t181 75Q632-691 632-584.85 632-542 618-502q-14 40-42 75l264 262-44 44ZM377-389q81.25 0 138.13-57.5Q572-504 572-585t-56.87-138.5Q458.25-781 377-781q-82.08 0-139.54 57.5Q180-666 180-585t57.46 138.5Q294.92-389 377-389Zm-31-85v-82h-82v-60h82v-81h60v81h81v60h-81v82h-60Z',
  zoomMenos: 'M796-121 533-384q-30 26-70 40.5T378-329q-108 0-183-75t-75-181q0-106 75-181t182-75q106 0 180.5 75T632-585q0 43-14 83t-42 75l264 262-44 44ZM377-389q81 0 138-57.5T572-585q0-81-57-138.5T377-781q-82 0-139.5 57.5T180-585q0 81 57.5 138.5T377-389ZM275-556v-60h201v60H275Z',
  voltar10: 'M339.5-108Q274-136 225-185t-77-114.5Q120-365 120-440h60q0 125 87.5 212.5T480-140q125 0 212.5-87.32T780-440q0-125.36-85-212.68Q610-740 485-740h-22l73 73-42 42-147-147 147-147 41 41-78 78h23q75 0 140.5 28T735-695q49 49 77 114.5T840-440q0 75-28 140.5T735-185q-49 49-114.5 77T480-80q-75 0-140.5-28ZM360-310v-212h-54v-49h104v261h-50Zm147 0q-18.7 0-31.35-12.65Q463-335.3 463-354v-173q0-18.7 12.65-31.35Q488.3-571 507-571h83q18.7 0 31.35 12.65Q634-545.7 634-527v173q0 18.7-12.65 31.35Q608.7-310 590-310h-83Zm6-50h71v-162h-71v162Z',
  avancar10: 'M360-310v-212h-54v-49h104v261h-50Zm147 0q-18.7 0-31.35-12.65Q463-335.3 463-354v-173q0-18.7 12.65-31.35Q488.3-571 507-571h83q18.7 0 31.35 12.65Q634-545.7 634-527v173q0 18.7-12.65 31.35Q608.7-310 590-310h-83Zm6-50h71v-162h-71v162ZM339.5-108Q274-136 225-185t-77-114.5Q120-365 120-440t28-140.5Q176-646 225-695t114.5-77Q405-800 480-800h21l-78-78 41-41 147 147-147 147-41-41 74-74h-17q-125.36 0-212.68 87.32Q180-565.36 180-440q0 125.36 87.5 212.68Q355-140 480-140t212.5-87.32Q780-314.64 780-440h60q0 75-28 140.5T735-185q-49 49-114.5 77T480-80q-75 0-140.5-28Z',
};

const fmtTempo = s => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), seg = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(seg).padStart(2, '0')}` : `${m}:${String(seg).padStart(2, '0')}`;
};
const VELOCIDADES = [0.5, 0.75, 1, 1.25, 1.5, 2];
const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3, 4];

function Imagem({ url, nome }) {
  const area = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [nat, setNat] = useState(null);
  const [caixa, setCaixa] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = area.current; if (!el) return;
    const medir = () => setCaixa({ w: el.clientWidth, h: el.clientHeight });
    medir(); const obs = new ResizeObserver(medir); obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const ajuste = nat && caixa.w ? Math.min((caixa.w - 32) / nat.w, (caixa.h - 32) / nat.h, 1) : 1; // nunca amplia além do tamanho real
  const passo = dir => setZoom(z => ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(z) + dir))]);
  return (
    <>
      <div className="midia-zoom" role="group" aria-label="Zoom da imagem">
        <button type="button" className="pdf-leitor-btn" aria-label="Diminuir zoom" disabled={zoom <= ZOOMS[0]} onClick={() => passo(-1)}><Icone d={I.zoomMenos} tam={20} /></button>
        <button type="button" className="pdf-leitor-zoom" aria-label="Tamanho ajustado à janela" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button type="button" className="pdf-leitor-btn" aria-label="Aumentar zoom" disabled={zoom >= ZOOMS[ZOOMS.length - 1]} onClick={() => passo(1)}><Icone d={I.zoomMais} tam={20} /></button>
      </div>
      <div className="midia-imagem-area" ref={area} tabIndex={0}>
        <img src={url} alt={nome} className="midia-imagem" draggable={false}
          onLoad={e => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          onDoubleClick={() => setZoom(z => (z === 1 ? 2 : 1))}
          style={nat ? { width: nat.w * ajuste * zoom, height: nat.h * ajuste * zoom } : undefined} />
      </div>
    </>
  );
}

function Video({ url }) {
  const caixa = useRef(null), video = useRef(null), esconder = useRef(0);
  const [tocando, setTocando] = useState(false);
  const [tempo, setTempo] = useState(0), [duracao, setDuracao] = useState(0), [buffer, setBuffer] = useState(0);
  const [volume, setVolume] = useState(1), [mudo, setMudo] = useState(false);
  const [velocidade, setVelocidade] = useState(1);
  const [tela, setTela] = useState(false);
  const [visivel, setVisivel] = useState(true);
  const [erro, setErro] = useState('');

  const mostrar = useCallback(() => {
    setVisivel(true); clearTimeout(esconder.current);
    esconder.current = setTimeout(() => { if (video.current && !video.current.paused) setVisivel(false); }, 2500);
  }, []);
  useEffect(() => () => clearTimeout(esconder.current), []);
  useEffect(() => {
    const aoMudar = () => setTela(document.fullscreenElement === caixa.current);
    document.addEventListener('fullscreenchange', aoMudar);
    return () => document.removeEventListener('fullscreenchange', aoMudar);
  }, []);

  const alternar = () => { const v = video.current; if (!v) return; if (v.paused) v.play().catch(() => {}); else v.pause(); mostrar(); };
  const pular = s => { const v = video.current; if (v) v.currentTime = Math.min(Math.max(0, v.currentTime + s), v.duration || 0); mostrar(); };
  const ajustarVolume = n => { const v = video.current; n = Math.min(1, Math.max(0, n)); v.volume = n; v.muted = n === 0; mostrar(); };
  const alternarTela = () => { if (document.fullscreenElement) document.exitFullscreen(); else caixa.current?.requestFullscreen?.().catch(() => {}); };
  const proximaVelocidade = () => { const v = video.current; const n = VELOCIDADES[(VELOCIDADES.indexOf(velocidade) + 1) % VELOCIDADES.length]; v.playbackRate = n; setVelocidade(n); mostrar(); };

  function teclas(e) {
    if (e.target.matches('input[type=range]') && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { /* deixa o controle deslizante tratar */ }
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') { if (e.target.closest('button')) return; e.preventDefault(); alternar(); }
    else if (k === 'arrowleft') { e.preventDefault(); pular(-5); }
    else if (k === 'arrowright') { e.preventDefault(); pular(5); }
    else if (k === 'arrowup') { e.preventDefault(); ajustarVolume(volume + 0.1); }
    else if (k === 'arrowdown') { e.preventDefault(); ajustarVolume(volume - 0.1); }
    else if (k === 'm') { video.current.muted = !video.current.muted; mostrar(); }
    else if (k === 'f') { e.preventDefault(); alternarTela(); }
  }

  const pct = duracao ? (tempo / duracao) * 100 : 0, pctBuf = duracao ? (buffer / duracao) * 100 : 0;
  return (
    <div ref={caixa} className={`video-player${visivel || !tocando ? '' : ' video-player-oculto'}${tela ? ' video-player-tela' : ''}`}
      onKeyDown={teclas} onPointerMove={mostrar} onPointerLeave={() => tocando && setVisivel(false)} tabIndex={0}>
      <video ref={video} src={url} preload="metadata" playsInline className="video-player-tela-video"
        onClick={alternar} onDoubleClick={alternarTela}
        onPlay={() => { setTocando(true); mostrar(); }} onPause={() => { setTocando(false); setVisivel(true); }} onEnded={() => { setTocando(false); setVisivel(true); }}
        onLoadedMetadata={e => setDuracao(e.currentTarget.duration)}
        onDurationChange={e => setDuracao(e.currentTarget.duration)}
        onTimeUpdate={e => setTempo(e.currentTarget.currentTime)}
        onProgress={e => { const v = e.currentTarget; if (v.buffered.length) setBuffer(v.buffered.end(v.buffered.length - 1)); }}
        onVolumeChange={e => { setVolume(e.currentTarget.volume); setMudo(e.currentTarget.muted || e.currentTarget.volume === 0); }}
        onError={() => setErro('Não foi possível reproduzir este vídeo. O formato pode não ser compatível com o navegador.')} />
      {erro && <div className="video-player-erro" role="alert">{erro}</div>}
      {!tocando && !erro && <button type="button" className="video-player-grande" aria-label="Reproduzir" onClick={alternar}><Icone d={I.play} tam={44} /></button>}
      <div className="video-player-controles">
        <input type="range" className="video-player-barra" aria-label="Posição do vídeo" min={0} max={duracao || 0} step={0.1} value={tempo}
          style={{ '--tocado': `${pct}%`, '--carregado': `${pctBuf}%` }}
          onChange={e => { video.current.currentTime = Number(e.target.value); setTempo(Number(e.target.value)); }} />
        <div className="video-player-linha">
          <button type="button" className="video-player-btn" aria-label={tocando ? 'Pausar (k)' : 'Reproduzir (k)'} onClick={alternar}><Icone d={tocando ? I.pause : I.play} /></button>
          <button type="button" className="video-player-btn" aria-label="Voltar 10 segundos" onClick={() => pular(-10)}><Icone d={I.voltar10} /></button>
          <button type="button" className="video-player-btn" aria-label="Avançar 10 segundos" onClick={() => pular(10)}><Icone d={I.avancar10} /></button>
          <button type="button" className="video-player-btn" aria-label={mudo ? 'Ativar som (m)' : 'Silenciar (m)'} onClick={() => { video.current.muted = !video.current.muted; }}><Icone d={mudo ? I.mudo : I.volume} /></button>
          <input type="range" className="video-player-volume" aria-label="Volume" min={0} max={1} step={0.05} value={mudo ? 0 : volume}
            style={{ '--tocado': `${(mudo ? 0 : volume) * 100}%` }} onChange={e => ajustarVolume(Number(e.target.value))} />
          <span className="video-player-tempo">{fmtTempo(tempo)} / {fmtTempo(duracao)}</span>
          <span className="video-player-espaco" />
          <button type="button" className="video-player-btn video-player-vel" aria-label={`Velocidade ${velocidade}x (clique para alterar)`} title="Velocidade" onClick={proximaVelocidade}>{velocidade}x</button>
          <button type="button" className="video-player-btn" aria-label={tela ? 'Sair da tela cheia (f)' : 'Tela cheia (f)'} onClick={alternarTela}><Icone d={tela ? I.telaSair : I.tela} /></button>
        </div>
      </div>
    </div>
  );
}

export default function LeitorMidia({ doc, linkExterno, podeEditar, onEditar, onBaixar, baixando, onFechar }) {
  const idDocumento = doc.id, mime = doc.arquivo_mime, nome = doc.arquivo_nome || doc.titulo;
  const dialog = useRef(null);
  const [url, setUrl] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const ehVideo = mime?.startsWith('video/');
  const ehPdf = mime === 'application/pdf';
  const visualizavel = ehPdf || ehVideo || ['image/jpeg', 'image/png'].includes(mime); // DOC/DOCX e outros só informações + download

  useEffect(() => { const d = dialog.current; if (d && !d.open) d.showModal(); if (mime !== "application/pdf") d?.querySelector(".midia-scroll")?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!visualizavel || ehPdf) { setCarregando(false); return; } // PDF carrega pelo próprio leitor
    let cancelado = false, criada = '';
    (async () => {
      try {
        const { data } = await api.get(`/documentacoes/${idDocumento}/download`, { responseType: 'blob' });
        if (cancelado) return;
        criada = URL.createObjectURL(new Blob([data], { type: mime }));
        setUrl(criada);
      } catch { if (!cancelado) setErro('Não foi possível abrir este arquivo. Tente novamente ou baixe-o.'); }
      finally { if (!cancelado) setCarregando(false); }
    })();
    return () => { cancelado = true; if (criada) URL.revokeObjectURL(criada); };
  }, [idDocumento, mime, visualizavel, ehPdf]);

  return (
    <dialog ref={dialog} className={`pdf-leitor midia-leitor${visualizavel ? "" : " midia-sem-previa"}`} aria-label={`Documento: ${doc.titulo}`}
      onCancel={e => { e.preventDefault(); onFechar(); }}
      onClick={e => { if (e.target === dialog.current) onFechar(); }}>
      <div className="pdf-leitor-barra">
        <strong className="pdf-leitor-titulo" title={nome}>{nome}</strong>
        <div className="pdf-leitor-controles">
          {doc.arquivo_nome && <button type="button" className="pdf-leitor-btn pdf-leitor-baixar" disabled={baixando} onClick={onBaixar} title="Baixar">
            <Icone d={I.baixar} tam={20} /><span>{baixando ? 'Baixando…' : 'Baixar'}</span>
          </button>}
          <button type="button" className="pdf-leitor-btn" aria-label="Fechar" onClick={onFechar}>✕</button>
        </div>
      </div>
      <div className="midia-scroll" tabIndex={-1}>
              {visualizavel && (
          <div className={`midia-corpo${ehPdf ? ' midia-corpo-pdf' : ''}`}>
            {ehPdf ? <LeitorPdf incorporado idDocumento={idDocumento} nome={nome} />
              : <>
                {carregando && <p className="pdf-leitor-msg" role="status">Carregando…</p>}
                {erro && <div className="alert alert-erro pdf-leitor-erro" role="alert">{erro}</div>}
                {url && (ehVideo ? <Video url={url} /> : <Imagem url={url} nome={nome} />)}
              </>}
          </div>
        )}
        <section className="midia-info" aria-label="Informações da documentação">
          <div className="midia-info-topo">
            <h2>{doc.titulo}</h2>
            {podeEditar && <button type="button" className="btn btn-primary btn-sm" disabled={doc.bloqueado} onClick={onEditar}>Editar</button>}
          </div>
          {doc.bloqueado && <p className="doc-blocked-note">Histórico protegido: usado por chamado concluído ou cancelado.</p>}
          <p className="document-meta">Por: {doc.responsavel?.nome} | {new Date(doc.criado_em).toLocaleDateString('pt-BR')}</p>
          {doc.categoria && <p><strong>Categoria:</strong> {doc.categoria.nome}</p>}
          {doc.ativo && <p><strong>Ativo vinculado:</strong> {doc.ativo.nome}</p>}
          {!!doc.chamados?.length && <div><strong>Chamados que usam este documento:</strong><ul className="document-linked-tickets">{doc.chamados.map(c => <li key={c.id}>#{c.id} — {c.titulo}</li>)}</ul></div>}
          {doc.descricao && <p className="midia-descricao">{doc.descricao}</p>}
          {linkExterno && <p><a href={linkExterno} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--cps-vermelho)' }}>🔗 {doc.link_externo}</a></p>}
        </section>
      </div>
    </dialog>
  );
}
