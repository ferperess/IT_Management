import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import SelectComNovo from '../components/SelectComNovo';
import LeitorMidia from '../components/LeitorMidia';
import PainelFiltros, { CampoFiltro } from '../components/PainelFiltros';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import usePageTitle from '../hooks/usePageTitle';

const formVazio = { titulo: '', descricao: '', link_externo: '', id_ativo: '', id_categoria: '' };
const filtrosDocumentacaoVazios = { busca: '', categoria: '', ativo: '', inicio: '', fim: '' };
const tamanhoMaximoArquivo = 5 * 1024 * 1024;
const normalizar = valor => String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function validarLinkExterno(valor) {
  if (typeof valor !== 'string') return '';
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function ModalCategoria({ titulo, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const modal = ref.current;
    modal.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      modal.close();
      document.body.style.overflow = '';
    };
  }, []);
  return (
    <dialog ref={ref} className="document-delete-dialog" aria-label={titulo} onCancel={e => { e.preventDefault(); onClose(); }}>
      <h2>{titulo}</h2>
      <hr className="divider" />
      {children}
    </dialog>
  );
}

export default function Documentacao() {
  const { usuario } = useAuth();
  const podeEditar = usuario?.perfil === 'ADMIN';

  const [docs, setDocs] = useState([]);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [erroLista, setErroLista] = useState('');
  const [ativos, setAtivos] = useState([]);
  const [filtros, setFiltros] = useState(filtrosDocumentacaoVazios);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState(formVazio);
  const [arquivo, setArquivo] = useState(null);
  const [editandoId, setEditandoId] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [baixando, setBaixando] = useState(null);
  const [midiaAberta, setMidiaAberta] = useState(null); // documento cuja imagem/vídeo está aberto
  const [alterandoCategoria, setAlterandoCategoria] = useState(null);
  const [documentoExcluir, setDocumentoExcluir] = useState(null);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState('');
  const [categoriasAtivas, setCategoriasAtivas] = useState([]);
  const [categoriaModal, setCategoriaModal] = useState(null);
  const [categorias, setCategorias] = useState([]);
  const [novaCategoria, setNovaCategoria] = useState('');
  const [categoriasSelecionadas, setCategoriasSelecionadas] = useState([]);
  const [carregandoCategorias, setCarregandoCategorias] = useState(false);
  const [processandoCategoria, setProcessandoCategoria] = useState(false);
  const [erroCategoria, setErroCategoria] = useState('');
  const exclusaoDialog = useRef(null);
  const exclusaoBotao = useRef(null);
  const travaExclusao = useRef(false);
  const formTitulo = useRef(null);
  const arquivoInput = useRef(null);
  const formBotao = useRef(null);
  const formularioAbertoAnteriormente = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();
  const cadastroDocumento = location.pathname === '/documentacao/cadastro';
  const edicaoDocumento = location.pathname === '/documentacao/edicao';
  const ativosDisponiveis = ativos.filter(a => !['INATIVO', 'BAIXA', 'INUTILIZADO'].includes(a.status));

  usePageTitle('Documentação');

  async function carregar() {
    setCarregandoLista(true); setErroLista('');
    const [d, a] = await Promise.allSettled([
      api.get('/documentacoes'),
      api.get('/ativos'),
    ]);
    if (d.status === 'fulfilled') setDocs(d.value.data);
    else setErroLista('Não foi possível carregar os documentos. Tente novamente.');
    if (a.status === 'fulfilled') setAtivos(a.value.data);
    setCarregandoLista(false);
  }

  async function carregarCategorias() {
    try {
      const resp = await api.get('/categorias-doc');
      setCategoriasAtivas(resp.data);
    } catch {
      setCategoriasAtivas([]);
    }
  }

  useEffect(() => { carregar(); }, []);
  useEffect(() => { if (podeEditar) carregarCategorias(); }, [podeEditar]);
  useEffect(() => {
    if (!documentoExcluir) return;
    const modal = exclusaoDialog.current;
    const overflowAnterior = document.body.style.overflow;
    modal.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      modal.close();
      document.body.style.overflow = overflowAnterior;
      if (exclusaoBotao.current?.isConnected) exclusaoBotao.current.focus();
      else formBotao.current?.focus();
    };
  }, [documentoExcluir]);
  useEffect(() => {
    if (cadastroDocumento) {
      if (!podeEditar) {
        navigate('/documentacao', { replace: true });
        return;
      }
      setEditandoId(null);
      setForm(formVazio);
      setArquivo(null);
      if (arquivoInput.current) arquivoInput.current.value = '';
      setMostrarForm(true);
      setErro(''); setSucesso('');
    } else if (edicaoDocumento) {
      if (!podeEditar) {
        navigate('/documentacao', { replace: true });
        return;
      }
      if (carregandoLista) return;
      const documento = docs.find(d => String(d.id) === String(location.state?.documentoId));
      if (!documento) {
        navigate('/documentacao', { replace: true });
        return;
      }
      if (String(editandoId) !== String(documento.id)) prepararEdicao(documento);
    } else {
      setMostrarForm(false);
      setEditandoId(null);
    }
  }, [cadastroDocumento, edicaoDocumento, podeEditar, navigate, carregandoLista, docs, editandoId, location.state]);
  useEffect(() => {
    if (mostrarForm) formTitulo.current?.focus();
    else if (formularioAbertoAnteriormente.current) formBotao.current?.focus();
    formularioAbertoAnteriormente.current = mostrarForm;
  }, [mostrarForm]);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const mudarFiltro = campo => e => setFiltros(f => ({ ...f, [campo]: e.target.value }));

  function novoForm() {
    navigate('/documentacao/cadastro');
  }

  function fecharForm() {
    setMostrarForm(false);
    setArquivo(null);
    if (arquivoInput.current) arquivoInput.current.value = '';
    setEditandoId(null);
    if (cadastroDocumento || edicaoDocumento) navigate('/documentacao', { replace: true });
  }

  function prepararEdicao(d) {
    setEditandoId(d.id);
    setForm({
      titulo: d.titulo,
      descricao: d.descricao || '',
      link_externo: d.link_externo || '',
      id_ativo: d.id_ativo || '',
      id_categoria: d.id_categoria ? String(d.id_categoria) : '',
    });
    setArquivo(null);
    if (arquivoInput.current) arquivoInput.current.value = '';
    setMostrarForm(true);
    setErro(''); setSucesso('');
  }

  function iniciarEdicao(d) {
    navigate('/documentacao/edicao', { state: { documentoId: String(d.id) } });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (salvando) return;
    if (arquivo && arquivo.size > tamanhoMaximoArquivo) {
      setErro('Arquivo muito grande. O limite é 5 MB.');
      setSucesso('');
      return;
    }
    setSalvando(true);
    setErro(''); setSucesso('');
    try {
      const fd = new FormData();
      fd.append('titulo', form.titulo);
      fd.append('descricao', form.descricao);
      fd.append('link_externo', form.link_externo);
      if (!editandoId) fd.append('id_ativo', form.id_ativo);
      fd.append('id_categoria', form.id_categoria);
      if (arquivo) fd.append('arquivo', arquivo);

      if (editandoId) {
        await api.put(`/documentacoes/${editandoId}`, fd);
        setSucesso('Documento atualizado!');
      } else {
        await api.post(`/documentacoes`, fd);
        setSucesso('Documento cadastrado!');
      }
      setForm(formVazio); setArquivo(null); setEditandoId(null); setMostrarForm(false);
      if (arquivoInput.current) arquivoInput.current.value = '';
      if (cadastroDocumento || edicaoDocumento) navigate('/documentacao', { replace: true });
      carregar();
    } catch (err) {
      setErro(err.response?.status === 413
        ? 'Arquivo muito grande. O limite é 5 MB.'
        : err.response?.data?.erro || 'Erro ao salvar documento.');
    } finally { setSalvando(false); }
  }

  async function baixarArquivo(doc) {
    setBaixando(doc.id);
    try {
      const resp = await api.get(`/documentacoes/${doc.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([resp.data], { type: resp.headers['content-type'] }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', doc.arquivo_nome || 'arquivo');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Erro ao baixar o arquivo.');
    } finally {
      setBaixando(null);
    }
  }

  function solicitarExclusao(documento, botao) {
    exclusaoBotao.current = botao;
    setErroExclusao('');
    setDocumentoExcluir(documento);
  }

  async function remover() {
    if (!documentoExcluir || travaExclusao.current) return;
    travaExclusao.current = true;
    setExcluindo(true); setErroExclusao('');
    try {
      await api.delete(`/documentacoes/${documentoExcluir.id}`);
      setDocs(lista => lista.filter(doc => doc.id !== documentoExcluir.id));
      setMidiaAberta(atual => atual?.id === documentoExcluir.id ? null : atual);
      setDocumentoExcluir(null);
    } catch (err) {
      setErroExclusao(err.response?.data?.erro || 'Não foi possível excluir o documento. Tente novamente.');
    } finally { travaExclusao.current = false; setExcluindo(false); }
  }

  function fecharCategorias() {
    if (processandoCategoria) return;
    setCategoriaModal(null);
    setNovaCategoria('');
    setCategoriasSelecionadas([]);
    setErroCategoria('');
  }

  function voltarMenuCategorias() {
    if (processandoCategoria) return;
    setCategoriaModal('menu');
    setNovaCategoria('');
    setCategoriasSelecionadas([]);
    setErroCategoria('');
  }

  function abrirCadastroCategoria() {
    setNovaCategoria(''); setErroCategoria('');
    setCategoriaModal('cadastro');
  }

  async function abrirInativacaoCategoria() {
    setCategoriasSelecionadas([]); setErroCategoria('');
    setCategorias([]);
    setCategoriaModal('inativar');
    setCarregandoCategorias(true);
    try {
      const resp = await api.get('/categorias-doc');
      setCategorias(resp.data);
    } catch (err) {
      setErroCategoria(err.response?.data?.erro || 'Não foi possível carregar as categorias.');
    } finally { setCarregandoCategorias(false); }
  }

  async function cadastrarCategoria(e) {
    e.preventDefault();
    if (processandoCategoria) return;
    setProcessandoCategoria(true); setErroCategoria('');
    try {
      await api.post('/categorias-doc', { nome: novaCategoria });
      setProcessandoCategoria(false);
      fecharCategorias();
      carregarCategorias();
      setErro(''); setSucesso('Categoria cadastrada!');
    } catch (err) {
      setErroCategoria(err.response?.data?.erro || 'Erro ao cadastrar categoria.');
      setProcessandoCategoria(false);
    }
  }

  // Criação rápida direto no menu da categoria: cadastra e já seleciona a nova categoria no formulário.
  async function criarCategoriaRapido(nome) {
    const { data } = await api.post('/categorias-doc', { nome });
    setCategoriasAtivas(lista => [...lista.filter(c => String(c.id) !== String(data.id)), data].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
    return String(data.id);
  }

  async function inativarCategorias() {
    if (processandoCategoria || !categoriasSelecionadas.length) return;
    setProcessandoCategoria(true); setErroCategoria('');
    try {
      await api.patch('/categorias-doc/inativar', { ids: categoriasSelecionadas });
      setProcessandoCategoria(false);
      fecharCategorias();
      carregarCategorias();
      setForm(f => categoriasSelecionadas.includes(f.id_categoria) ? { ...f, id_categoria: '' } : f);
      setErro(''); setSucesso('Categoria(s) inativada(s)!');
    } catch (err) {
      setErroCategoria(err.response?.data?.erro || 'Erro ao inativar categorias.');
      setProcessandoCategoria(false);
    }
  }

  const alternarCategoria = id => setCategoriasSelecionadas(sel => sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]);

  function fmtData(d) {
    return d ? new Date(d).toLocaleDateString('pt-BR') : '-';
  }

  const ativoDocumentoEditado = docs.find(doc => String(doc.id) === String(editandoId))?.ativo;
  const categoriaDocumentoEditada = docs.find(doc => String(doc.id) === String(editandoId))?.categoria;
  const periodoInvalido = filtros.inicio && filtros.fim && filtros.inicio > filtros.fim;
  const docsFiltrados = docs.filter(doc => {
    const registro = new Date(doc.criado_em);
    return !periodoInvalido
      && (!filtros.categoria || (filtros.categoria === 'sem' ? !doc.id_categoria : String(doc.id_categoria) === filtros.categoria))
      && (!filtros.busca.trim() || [doc.titulo, doc.ativo?.nome, doc.categoria?.nome].some(campo => normalizar(campo).includes(normalizar(filtros.busca.trim()))))
      && (!filtros.ativo || String(doc.id_ativo ?? doc.ativo?.id ?? '') === filtros.ativo)
      && (!filtros.inicio || registro >= new Date(`${filtros.inicio}T00:00:00`))
      && (!filtros.fim || registro <= new Date(`${filtros.fim}T23:59:59.999`));
  });
  // Categorias do filtro: ativas + as que ainda têm documentos, e "Sem categoria" quando houver.
  const categoriasFiltro = (() => {
    const mapa = new Map();
    categoriasAtivas.forEach(c => mapa.set(String(c.id), c.nome));
    docs.forEach(d => { if (d.id_categoria && d.categoria) mapa.set(String(d.id_categoria), d.categoria.nome); });
    return [...mapa].sort((x, y) => x[1].localeCompare(y[1], 'pt-BR'));
  })();
  async function alterarCategoria(doc, idCategoria) { // troca rápida de categoria na própria lista
    if (alterandoCategoria) return;
    setAlterandoCategoria(doc.id); setErro(''); setSucesso('');
    try {
      const fd = new FormData(); fd.append('id_categoria', idCategoria);
      const { data } = await api.put(`/documentacoes/${doc.id}`, fd);
      setDocs(lista => lista.map(x => x.id === data.id ? { ...x, ...data } : x));
      setSucesso('Categoria alterada!');
    } catch (err) { setErro(err.response?.data?.erro || 'Não foi possível alterar a categoria.'); }
    finally { setAlterandoCategoria(null); }
  }
  const filtrosAtivos = Object.values(filtros).filter(v => v && String(v).trim()).length;

  return (
    <>
      <Navbar />
      <main>
        {podeEditar && (
          <div className="card-box documentation-form-card" hidden={!mostrarForm}>
            <section id="documentacao-formulario" className="documentation-form" aria-labelledby="documentacao-formulario-titulo">
              <h2 id="documentacao-formulario-titulo">{editandoId ? 'Editar Documento' : 'Cadastrar Documentação'}</h2>
              <hr className="divider" />
              {erro && <div className="alert alert-erro">{erro}</div>}
              {sucesso && <div className="alert alert-sucesso">{sucesso}</div>}
              <form onSubmit={handleSubmit} style={{ marginTop: 15 }}>
                <div className="form-group">
                  <label htmlFor="documentacao-campo-1">Título do Documento</label>
                  <input ref={formTitulo} id="documentacao-campo-1" className="form-control" placeholder="Ex: Manual de Configuração da Rede Wi-Fi" value={form.titulo} onChange={set('titulo')} required />
                </div>
                <div className="form-group">
                  <label htmlFor="documentacao-campo-2">Descrição</label>
                  <textarea id="documentacao-campo-2" className="form-control" placeholder="Ex: Documento técnico de referência com instruções e parâmetros da rede" rows={3} value={form.descricao} onChange={set('descricao')} required />
                </div>
                <div className="form-row">
                  {editandoId ? (
                    <div className="form-group">
                      <label>Ativo Relacionado</label>
                      <p className="form-control" aria-readonly="true">{ativoDocumentoEditado?.nome || '— Nenhum —'}</p>
                    </div>
                  ) : (
                    <div className="form-group">
                      <label htmlFor="documentacao-campo-3">Ativo Relacionado (Opcional)</label>
                      <select id="documentacao-campo-3" className="form-control" value={form.id_ativo} onChange={set('id_ativo')}>
                        <option value="">— Nenhum —</option>
                        {ativosDisponiveis.map(a => (
                          <option key={a.id} value={a.id}>{a.nome} ({a.tipo})</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="form-group">
                    <label htmlFor="documentacao-campo-4">Categoria</label>
                    <SelectComNovo id="documentacao-campo-4" value={form.id_categoria} onChange={v => setForm(f => ({ ...f, id_categoria: v }))} required rotuloNovo="Nova categoria…" placeholderNovo="Nome da nova categoria (ex: Manuais)" maxLength={100} onCriar={criarCategoriaRapido}>
                      <option value="">— Selecione —</option>
                      {categoriaDocumentoEditada && !categoriasAtivas.some(c => String(c.id) === String(categoriaDocumentoEditada.id)) && (
                        <option value={categoriaDocumentoEditada.id}>{categoriaDocumentoEditada.nome} (inativa)</option>
                      )}
                      {categoriasAtivas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                    </SelectComNovo>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="documentacao-campo-5">Link Externo (Opcional)</label>
                    <input id="documentacao-campo-5" type="url" className="form-control" placeholder="https://..." value={form.link_externo} onChange={set('link_externo')} />
                  </div>
                  <div className="form-group">
                    <label htmlFor="documentacao-campo-6">Arquivo (PDF, DOC, DOCX, JPG, PNG, MP4 ou WEBM)</label>
                    <input ref={arquivoInput} id="documentacao-campo-6" type="file" accept=".pdf,.jpg,.jpeg,.png,.mp4,.webm,.doc,.docx" className="form-control" onChange={e => { setArquivo(e.target.files[0] || null); setErro(''); }} required={!editandoId} />
                    <small className="document-help-text">Tamanho máximo do arquivo: 5 MB (para vídeo, use MP4 ou WEBM comprimido).</small>
                    {editandoId && <small className="document-help-text">Deixe em branco para manter o arquivo atual.</small>}
                  </div>
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={fecharForm}>Cancelar</button>
                  <button type="submit" className="btn btn-primary" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar Documento'}</button>
                </div>
              </form>
            </section>
          </div>
        )}
        <div className="card-box" hidden={mostrarForm}>
          {!mostrarForm && sucesso && <div className="alert alert-sucesso" role="status">{sucesso}</div>}
          <div className="page-header">
            <h1>Base de Conhecimento / Documentação</h1>
            <div className="document-list-actions">
              {podeEditar && (
                <button ref={formBotao} className="btn btn-primary" aria-expanded={mostrarForm} aria-controls="documentacao-formulario" onClick={() => mostrarForm ? fecharForm() : novoForm()}>
                  {mostrarForm ? 'Recolher formulário' : '+ Novo Documento'}
                </button>
              )}
              {podeEditar && (
                <button type="button" className="btn btn-primary" onClick={() => { setSucesso(''); setCategoriaModal('menu'); }}>Categorias</button>
              )}
            </div>
          </div>
          <PainelFiltros
            id="documentacao-filtros"
            ativos={filtrosAtivos}
            descricaoExtras="período de registro"
            onLimpar={() => setFiltros(filtrosDocumentacaoVazios)}
            resultados={carregandoLista || erroLista ? '' : `${docsFiltrados.length} de ${docs.length} documentos`}
            aviso={periodoInvalido && <div className="alert alert-erro" role="alert">A data final deve ser igual ou posterior à inicial.</div>}
            principais={<>
              <CampoFiltro id="documentacao-filtro-busca" label="Buscar documento"><input id="documentacao-filtro-busca" type="search" className="form-control" placeholder="Título, ativo relacionado ou categoria" value={filtros.busca} onChange={mudarFiltro('busca')} /></CampoFiltro>
              <CampoFiltro id="documentacao-filtro-categoria" label="Categoria">
                <select id="documentacao-filtro-categoria" className="form-control" value={filtros.categoria} onChange={mudarFiltro('categoria')}>
                  <option value="">Todas</option>
                  {categoriasFiltro.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                  <option value="sem">Sem categoria</option>
                </select>
              </CampoFiltro>
              <CampoFiltro id="documentacao-filtro-ativo" label="Ativo">
                <select id="documentacao-filtro-ativo" className="form-control" value={filtros.ativo} onChange={mudarFiltro('ativo')}>
                  <option value="">Todos</option>
                  {ativos.map(a => <option key={a.id} value={String(a.id)}>{a.nome}</option>)}
                </select>
              </CampoFiltro>
            </>}
            extras={<>
              <CampoFiltro id="documentacao-filtro-inicio" label="Registro a partir de"><input id="documentacao-filtro-inicio" type="date" lang="pt-BR" className="form-control" value={filtros.inicio} max={filtros.fim || undefined} onChange={mudarFiltro('inicio')} /></CampoFiltro>
              <CampoFiltro id="documentacao-filtro-fim" label="Registro até"><input id="documentacao-filtro-fim" type="date" lang="pt-BR" className="form-control" value={filtros.fim} min={filtros.inicio || undefined} onChange={mudarFiltro('fim')} /></CampoFiltro>
            </>}
          />
          {carregandoLista ? <p className="list-feedback" role="status">Carregando documentos…</p> : erroLista ? (
            <div className="alert alert-erro" role="alert">{erroLista} <button type="button" className="btn btn-secondary btn-sm" onClick={() => carregar()}>Tentar novamente</button></div>
          ) : (
          <>
          <div className="table-scroll" role="region" aria-label="Tabela de documentos"
 tabIndex={0}><table className="cps-table cps-table-stack">
            <thead>
              <tr><th scope="col">Título</th><th scope="col">Categoria</th><th scope="col">Ativo Vinculado</th><th scope="col">Responsável</th><th scope="col">Data Registro</th><th scope="col">Ações</th></tr>
            </thead>
            <tbody>
              {docsFiltrados.map(d => (
                <tr key={d.id}>
                  <td data-label="Título">{d.titulo}</td>
                  <td data-label="Categoria">
                    {podeEditar && !d.bloqueado ? (
                      <select className="form-control doc-categoria-select" aria-label={`Categoria de ${d.titulo}`} value={d.id_categoria ? String(d.id_categoria) : ''} disabled={alterandoCategoria === d.id}
                        onChange={e => alterarCategoria(d, e.target.value)}>
                        <option value="">— Sem categoria —</option>
                        {d.categoria && !categoriasAtivas.some(c => String(c.id) === String(d.categoria.id)) && <option value={d.categoria.id}>{d.categoria.nome} (inativa)</option>}
                        {categoriasAtivas.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                      </select>
                    ) : d.categoria?.nome ? <span className="badge badge-andamento">{d.categoria.nome}</span> : <span className="document-empty-value">—</span>}
                  </td>
                  <td data-label="Ativo Vinculado">{d.ativo ? d.ativo.nome : <span className="document-empty-value">—</span>}</td>
                  <td data-label="Responsável">{d.responsavel?.nome}</td>
                  <td data-label="Data Registro">{fmtData(d.criado_em)}</td>
                  <td data-label="Ações">
                    <div className="actions-bar">
                      <button className="btn btn-secondary btn-sm" onClick={() => setMidiaAberta(d)}>Ver</button>
                      {d.arquivo_nome && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => baixarArquivo(d)}
                          disabled={baixando === d.id}
                        >
                          {baixando === d.id ? '...' : 'Baixar'}
                        </button>
                      )}
                      {podeEditar && (d.bloqueado ? (
                        <>
                          <button className="btn btn-secondary btn-sm" disabled aria-describedby={`doc-bloqueado-${d.id}`}>Editar</button>
                          {usuario?.perfil === 'ADMIN' && (
                            <button className="btn btn-danger btn-sm" disabled aria-describedby={`doc-bloqueado-${d.id}`}>Remover</button>
                          )}
                          <small id={`doc-bloqueado-${d.id}`} className="doc-blocked-note">Histórico protegido: usado por chamado concluído ou cancelado.</small>
                        </>
                      ) : (
                        <>
                          <button className="btn btn-secondary btn-sm" onClick={() => iniciarEdicao(d)}>Editar</button>
                          {usuario?.perfil === 'ADMIN' && (
                            <button className="btn btn-danger btn-sm" onClick={e => solicitarExclusao(d, e.currentTarget)}>Remover</button>
                          )}
                        </>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
              {docs.length === 0 ? (
                <tr><td colSpan={6} className="table-empty-state">Nenhum documento cadastrado.</td></tr>
              ) : docsFiltrados.length === 0 && (
                <tr><td colSpan={6} className="table-empty-state">Nenhum documento corresponde aos filtros.</td></tr>
              )}
            </tbody>
          </table></div>
          </>
          )}
        </div>

        {/* Leitura */}

      </main>
      {midiaAberta && <LeitorMidia doc={midiaAberta} linkExterno={validarLinkExterno(midiaAberta.link_externo)} podeEditar={podeEditar} baixando={baixando === midiaAberta.id} onBaixar={() => baixarArquivo(midiaAberta)} onEditar={() => { const d = midiaAberta; setMidiaAberta(null); iniciarEdicao(d); }} onFechar={() => setMidiaAberta(null)} />}
      {categoriaModal && (
        <ModalCategoria titulo="Categorias" onClose={fecharCategorias}>
          <div className="form-actions" style={{ justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" autoFocus onClick={abrirCadastroCategoria}>Cadastrar Categoria</button>
            <button type="button" className="btn btn-primary" onClick={abrirInativacaoCategoria}>Inativar Categoria</button>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={fecharCategorias}>Fechar</button>
          </div>
        </ModalCategoria>
      )}
      {categoriaModal === 'cadastro' && (
        <ModalCategoria titulo="Cadastrar Categoria" onClose={voltarMenuCategorias}>
          <form onSubmit={cadastrarCategoria}>
            <div className="form-group" style={{ textAlign: 'left' }}>
              <label htmlFor="categoria-nome">Nome da Categoria</label>
              <input id="categoria-nome" className="form-control" placeholder="Ex: Manuais" value={novaCategoria} onChange={e => setNovaCategoria(e.target.value)} maxLength={100} required autoFocus />
            </div>
            {erroCategoria && <div className="alert alert-erro" role="alert">{erroCategoria}</div>}
            <div className="form-actions">
              <button type="button" className="btn btn-secondary"               disabled={processandoCategoria} onClick={voltarMenuCategorias}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={processandoCategoria || !novaCategoria.trim()}>{processandoCategoria ? 'Cadastrando…' : 'Cadastrar'}</button>
            </div>
          </form>
        </ModalCategoria>
      )}
      {categoriaModal === 'inativar' && (
        <ModalCategoria titulo="Inativar Categoria" onClose={voltarMenuCategorias}>
          <div style={{ textAlign: 'left' }}>
            {carregandoCategorias ? <p role="status">Carregando categorias…</p> : categorias.length === 0 ? (
              !erroCategoria && <p>Nenhuma categoria cadastrada.</p>
            ) : (
              <fieldset style={{ border: 0, padding: 0, margin: 0, maxHeight: 280, overflowY: 'auto' }}>
                <legend className="sr-only">Categorias cadastradas</legend>
                {categorias.map(c => (
                  <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', cursor: 'pointer' }}>
                    <input type="checkbox" checked={categoriasSelecionadas.includes(c.id)} onChange={() => alternarCategoria(c.id)} />
                    {c.nome}
                  </label>
                ))}
              </fieldset>
            )}
          </div>
          {erroCategoria && <div className="alert alert-erro" role="alert">{erroCategoria}</div>}
          <div className="form-actions">
            <button type="button" className="btn btn-secondary"             disabled={processandoCategoria} onClick={voltarMenuCategorias}>Cancelar</button>
            <button type="button" className="btn btn-primary" disabled={processandoCategoria || !categoriasSelecionadas.length} onClick={inativarCategorias}>{processandoCategoria ? 'Inativando…' : 'Inativar'}</button>
          </div>
        </ModalCategoria>
      )}
      <dialog ref={exclusaoDialog} className="document-delete-dialog" aria-labelledby="document-delete-title" aria-describedby="document-delete-description document-delete-warning" onCancel={e => e.preventDefault()}>
        <h2 id="document-delete-title">Excluir Documento</h2>
        <hr className="divider" />
        <p id="document-delete-description">Confirma que deseja excluir o documento abaixo?</p>
        <p className="document-delete-name"><strong>{documentoExcluir?.titulo}</strong></p>
        <p id="document-delete-warning">Esta ação é irreversível e não será possível recuperá-lo.</p>
        {erroExclusao && <div className="alert alert-erro" role="alert">{erroExclusao}</div>}
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" autoFocus disabled={excluindo} onClick={() => { if (!travaExclusao.current) setDocumentoExcluir(null); }}>Cancelar</button>
          <button type="button" className="btn btn-primary" disabled={excluindo} onClick={remover}>{excluindo ? 'Excluindo…' : 'Confirmar'}</button>
        </div>
      </dialog>
    </>
  );
}