import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ConfirmarInativacao from '../components/ConfirmarInativacao';
import SelectComNovo from '../components/SelectComNovo';
import PainelFiltros, { CampoFiltro } from '../components/PainelFiltros';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import usePageTitle from '../hooks/usePageTitle';

const tiposOpts = [
  { value: 'COMPUTADOR', label: 'Desktop / Computador' },
  { value: 'NOTEBOOK', label: 'Notebook' },
  { value: 'IMPRESSORA', label: 'Impressora' },
  { value: 'SERVIDOR', label: 'Servidor' },
  { value: 'REDE', label: 'Rede (Switch/Roteador)' },
  { value: 'MONITOR', label: 'Monitor' },
  { value: 'PERIFERICO', label: 'Periférico' },
  { value: 'OUTRO', label: 'Outro' },
];
const tipoLabel = Object.fromEntries(tiposOpts.map(({ value, label }) => [value, label]));
const tipoLegado = { Desktop: 'COMPUTADOR', Notebook: 'NOTEBOOK', Impressora: 'IMPRESSORA', Servidor: 'SERVIDOR', 'Rede (Switch/Roteador)': 'REDE', Outro: 'OUTRO' };
const statusOpts = ['ATIVO', 'MANUTENCAO', 'BAIXA', 'INUTILIZADO'];
const statusLabel = { ATIVO: 'Ativo', MANUTENCAO: 'Em Manutenção', EM_MANUTENCAO: 'Em Manutenção', BAIXA: 'Baixa', INUTILIZADO: 'Inutilizado', INATIVO: 'Baixa' };
const badgeMap = { ATIVO: 'ativo', MANUTENCAO: 'manutencao', EM_MANUTENCAO: 'manutencao', BAIXA: 'baixa', INUTILIZADO: 'inutilizado', INATIVO: 'baixa' };
// Valores antigos continuam funcionando: EM_MANUTENCAO = Em Manutenção e INATIVO = Baixa.
const statusCanon = s => ({ EM_MANUTENCAO: 'MANUTENCAO', INATIVO: 'BAIXA' })[s] || s;
const minusculo = texto => texto.toLocaleLowerCase('pt-BR');
const tipoNovoValido = /^[\p{L}\p{N}][\p{L}\p{N} ./()&+-]*$/u;

const formVazio = { nome: '', patrimonio: '', sem_patrimonio: false, tipo: 'COMPUTADOR', id_local: '', data_aquisicao: '', data_desconhecida: false, status: 'ATIVO' };
const filtrosVazios = { busca: '', id_local: '', tipo: '', status: '', patrimonio: '', data: '' };
const SEM_LOCAL = '__sem_local__';

// Situação do patrimônio: "Não contém" é uma escolha explícita; vazio sem a marca = ainda não informado (cadastros antigos).
const situacaoPatrimonio = a => a.sem_patrimonio ? 'NAO_CONTEM' : a.patrimonio ? 'COM' : 'NAO_INFORMADO';
const situacaoData = a => a.data_desconhecida ? 'DESCONHECIDA' : a.data_aquisicao ? 'INFORMADA' : 'NAO_INFORMADA';
const patrimonioOpts = [['COM', 'Com patrimônio'], ['NAO_CONTEM', 'Não contém'], ['NAO_INFORMADO', 'Não informado']];
const dataOpts = [['INFORMADA', 'Informada'], ['DESCONHECIDA', 'Desconhecida'], ['NAO_INFORMADA', 'Não informada']];
const textoPatrimonio = a => ({ NAO_CONTEM: 'Não contém', COM: a.patrimonio, NAO_INFORMADO: '—' })[situacaoPatrimonio(a)];
const textoData = a => ({ DESCONHECIDA: 'Desconhecida', INFORMADA: a.data_aquisicao?.slice(0, 10).split('-').reverse().join('/'), NAO_INFORMADA: '—' })[situacaoData(a)];
const idLocalDe = a => String(a.id_local ?? a.local?.id ?? '');
const normalizarBusca = texto => String(texto ?? '').toLocaleLowerCase('pt-BR');

export default function Ativos() {
  const { usuario } = useAuth();
  const podeEditar = usuario?.perfil === 'ADMIN';

  const [ativos, setAtivos] = useState([]);
  const [ativoInativar, setAtivoInativar] = useState(null);
  const cadastroBotao = useRef(null);
  const [locais, setLocais] = useState([]);
  const [tiposExtras, setTiposExtras] = useState([]);
  const [carregandoLocais, setCarregandoLocais] = useState(false);
  const [erroLocais, setErroLocais] = useState('');
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [erroLista, setErroLista] = useState('');
  const [filtros, setFiltros] = useState(filtrosVazios);
  const [form, setForm] = useState(formVazio);
  const [editandoId, setEditandoId] = useState(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [mostrarForm, setMostrarForm] = useState(false);
  const [historico, setHistorico] = useState([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);
  const [erroHistorico, setErroHistorico] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const cadastroAtivo = location.pathname === '/ativos/cadastro';
  const edicaoAtivo = location.pathname === '/ativos/edicao';

  usePageTitle('Ativos');

  async function carregar() {
    setCarregandoLista(true); setErroLista('');
    try {
      const { data } = await api.get('/ativos');
      setAtivos(data);
    } catch {
      setErroLista('Não foi possível carregar os ativos. Tente novamente.');
    } finally { setCarregandoLista(false); }
  }

  useEffect(() => {
    carregar();
    carregarLocais();
  }, []);
  useEffect(() => {
    if (cadastroAtivo) {
      if (!podeEditar) {
        navigate('/ativos', { replace: true });
        return;
      }
      setEditandoId(null);
      setForm(formVazio);
      setMostrarForm(true);
      setErro(''); setSucesso('');
      carregarLocais();
    } else if (edicaoAtivo) {
      if (!podeEditar) {
        navigate('/ativos', { replace: true });
        return;
      }
      if (carregandoLista) return;
      const ativo = ativos.find(a => String(a.id) === String(location.state?.ativoId));
      if (!ativo) {
        navigate('/ativos', { replace: true });
        return;
      }
      if (String(editandoId) !== String(ativo.id)) prepararEdicao(ativo);
    } else {
      setMostrarForm(false);
      setEditandoId(null);
    }
  }, [cadastroAtivo, edicaoAtivo, podeEditar, navigate, carregandoLista, ativos, editandoId, location.state]);

  async function carregarLocais() {
    setCarregandoLocais(true); setErroLocais('');
    try {
      const { data } = await api.get('/locais');
      setLocais(data);
    } catch { setErroLocais('Não foi possível carregar as localizações.'); }
    finally { setCarregandoLocais(false); }
  }
  const rotuloTipo = t => tipoLabel[t] || tipoLabel[tipoLegado[t]] || t;
  const termoBusca = normalizarBusca(filtros.busca.trim());
  const textoBusca = a => normalizarBusca([a.nome, a.patrimonio, textoPatrimonio(a), a.local?.nome || 'Sem local', rotuloTipo(a.tipo), statusLabel[statusCanon(a.status)], textoData(a)].filter(Boolean).join(' '));
  const ativosFiltrados = ativos.filter(a => {
    const status = statusCanon(a.status);
    // A busca cobre equipamento, patrimônio, local, tipo, status e datas (ex.: "lab 2", "manutenção", "não contém").
    return (!termoBusca || textoBusca(a).includes(termoBusca))
      && (!filtros.id_local || (filtros.id_local === SEM_LOCAL ? !idLocalDe(a) : idLocalDe(a) === filtros.id_local))
      && (!filtros.tipo || (tipoLegado[a.tipo] || a.tipo) === filtros.tipo)
      && (!filtros.status || status === filtros.status)
      && (!filtros.patrimonio || situacaoPatrimonio(a) === filtros.patrimonio)
      && (!filtros.data || situacaoData(a) === filtros.data);
  });
  // Locais do filtro: os ativos para cadastro + locais inativos que ainda têm equipamentos.
  const locaisFiltro = (() => {
    const mapa = new Map(locais.map(l => [String(l.id), { id: String(l.id), nome: l.nome }]));
    ativos.forEach(a => { if (a.local && !mapa.has(String(a.local.id))) mapa.set(String(a.local.id), { id: String(a.local.id), nome: `${a.local.nome} (inativo)` }); });
    return [...mapa.values()].sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  })();
  // Tipos: os padrão + os já usados em ativos + os criados agora no formulário (ainda não salvos).
  const tiposDisponiveis = (() => {
    const vistos = new Set(tiposOpts.flatMap(t => [minusculo(t.value), minusculo(t.label)]));
    const extras = [];
    for (const t of [...ativos.map(a => tipoLegado[a.tipo] || a.tipo), ...tiposExtras]) {
      if (!t || vistos.has(minusculo(t))) continue;
      vistos.add(minusculo(t));
      extras.push({ value: t, label: t });
    }
    extras.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
    return [...tiposOpts, ...extras];
  })();

  function criarTipo(texto) {
    const limpo = texto.trim().replace(/\s+/g, ' ');
    if (limpo.length < 2 || limpo.length > 40 || !tipoNovoValido.test(limpo)) {
      throw new Error('Use de 2 a 40 caracteres (letras, números, espaço e - . / ( ) & +).');
    }
    const chave = minusculo(limpo);
    const existente = tiposDisponiveis.find(t => minusculo(t.value) === chave || minusculo(t.label) === chave);
    if (existente) return existente.value; // já existe: apenas seleciona
    setTiposExtras(lista => [...lista, limpo]);
    return limpo; // fica salvo junto com o ativo
  }
  async function criarLocal(nome) {
    const { data } = await api.post('/locais', { nome });
    setLocais(lista => [...lista.filter(l => String(l.id) !== String(data.id)), data].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
    return String(data.id);
  }

  const filtrosAtivos = Object.values(filtros).filter(valor => valor && valor.trim()).length;
  const mudarFiltro = campo => e => setFiltros(f => ({ ...f, [campo]: e.target.value }));
  const ativoEditado = ativos.find(a => a.id === editandoId);
  const localAnterior = ativoEditado?.local;

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  function carregarHistorico(id) {
    setHistorico([]);
    setCarregandoHistorico(true);
    setErroHistorico('');
    api.get(`/ativos/${id}/historico`)
      .then(({ data }) => setHistorico(data))
      .catch(() => setErroHistorico('Não foi possível carregar o histórico deste ativo.'))
      .finally(() => setCarregandoHistorico(false));
  }

  function prepararEdicao(a) {
    setEditandoId(a.id);
    setForm({
      nome: a.nome, patrimonio: a.patrimonio || '', sem_patrimonio: !!a.sem_patrimonio, tipo: tipoLegado[a.tipo] || a.tipo, id_local: a.id_local ? String(a.id_local) : '',
      data_aquisicao: a.data_aquisicao ? a.data_aquisicao.slice(0, 10) : '', data_desconhecida: !!a.data_desconhecida,
      status: statusCanon(a.status),
    });
    setMostrarForm(true);
    carregarLocais();
    setErro(''); setSucesso('');
    carregarHistorico(a.id);
  }

  function iniciarEdicao(a) {
    navigate('/ativos/edicao', { state: { ativoId: String(a.id) } });
  }

  function novoForm() {
    navigate('/ativos/cadastro');
  }

  function fecharForm() {
    setMostrarForm(false);
    setHistorico([]);
    setEditandoId(null);
    if (cadastroAtivo || edicaoAtivo) navigate('/ativos', { replace: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErro(''); setSucesso('');
    try {
      if (editandoId) {
        const payload = {};
        const statusAtual = statusCanon(ativoEditado.status);
        if (form.status !== statusAtual) payload.status = form.status;
        if (String(form.id_local) !== String(ativoEditado.id_local || '')) payload.id_local = form.id_local;
        if (!Object.keys(payload).length) {
          setSucesso('Nenhuma alteração para salvar.');
          return;
        }
        await api.put(`/ativos/${editandoId}`, payload);
        setSucesso('Ativo atualizado com sucesso!');
      } else {
        await api.post('/ativos', {
          ...form,
          patrimonio: form.sem_patrimonio ? '' : form.patrimonio,
          data_aquisicao: form.data_desconhecida ? '' : form.data_aquisicao,
        });
        setSucesso('Ativo cadastrado com sucesso!');
      }
      setForm(formVazio);
      setEditandoId(null);
      setMostrarForm(false);
      setHistorico([]);
      if (cadastroAtivo || edicaoAtivo) navigate('/ativos', { replace: true });
      carregar();
    } catch (err) {
      setErro(err.response?.data?.erro || 'Erro ao salvar ativo.');
    }
  }

  async function inativar() {
    await api.put(`/ativos/${ativoInativar.id}`, { status: 'BAIXA' });
    setAtivos(lista => lista.map(a => a.id === ativoInativar.id ? { ...a, status: 'BAIXA' } : a));
    setAtivoInativar(null);
  }

  return (
    <>
      <Navbar />
      <main>
        <div className="card-box" hidden={mostrarForm}>
          <div className="page-header">
            <h1>Gestão de Ativos</h1>
            <div className="document-list-actions">
              {podeEditar && (
                <button ref={cadastroBotao} className="btn btn-primary" onClick={novoForm}>+ Cadastrar Ativo</button>
              )}
            </div>
          </div>
          <PainelFiltros
            id="ativos-filtros"
            ativos={filtrosAtivos}
            descricaoExtras="patrimônio e data de aquisição"
            onLimpar={() => setFiltros(filtrosVazios)}
            resultados={carregandoLista || erroLista ? '' : `${ativosFiltrados.length} de ${ativos.length} ativos`}
            principais={<>
              <CampoFiltro id="ativos-filtro-busca" label="Buscar ativo"><input id="ativos-filtro-busca" type="search" className="form-control" placeholder="Equipamento, patrimônio, laboratório, tipo ou status" value={filtros.busca} onChange={mudarFiltro('busca')} /></CampoFiltro>
              <CampoFiltro id="ativos-filtro-localizacao" label="Localização">
                <select id="ativos-filtro-localizacao" className="form-control" value={filtros.id_local} onChange={mudarFiltro('id_local')} disabled={carregandoLocais && !locaisFiltro.length}>
                  <option value="">{carregandoLocais ? 'Carregando localizações…' : 'Todas'}</option>
                  {locaisFiltro.map(local => <option key={local.id} value={local.id}>{local.nome}</option>)}
                  <option value={SEM_LOCAL}>Sem local</option>
                </select>
                {erroLocais && <p role="alert">{erroLocais} <button type="button" className="btn btn-secondary btn-sm" onClick={carregarLocais}>Tentar novamente</button></p>}
              </CampoFiltro>
              <CampoFiltro id="ativos-filtro-tipo" label="Tipo">
                <select id="ativos-filtro-tipo" className="form-control" value={filtros.tipo} onChange={mudarFiltro('tipo')}>
                  <option value="">Todos</option>
                  {tiposDisponiveis.map(tipo => <option key={tipo.value} value={tipo.value}>{tipo.label}</option>)}
                </select>
              </CampoFiltro>
              <CampoFiltro id="ativos-filtro-status" label="Status">
                <select id="ativos-filtro-status" className="form-control" value={filtros.status} onChange={mudarFiltro('status')}>
                  <option value="">Todos</option>
                  {statusOpts.map(status => <option key={status} value={status}>{statusLabel[status]}</option>)}
                </select>
              </CampoFiltro>
            </>}
            extras={<>
              <CampoFiltro id="ativos-filtro-patrimonio" label="Patrimônio">
                <select id="ativos-filtro-patrimonio" className="form-control" value={filtros.patrimonio} onChange={mudarFiltro('patrimonio')}>
                  <option value="">Todos</option>
                  {patrimonioOpts.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                </select>
              </CampoFiltro>
              <CampoFiltro id="ativos-filtro-data" label="Data de aquisição">
                <select id="ativos-filtro-data" className="form-control" value={filtros.data} onChange={mudarFiltro('data')}>
                  <option value="">Todas</option>
                  {dataOpts.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                </select>
              </CampoFiltro>
            </>}
          />
          {carregandoLista ? <p className="list-feedback" role="status">Carregando ativos…</p> : erroLista ? (
            <div className="alert alert-erro" role="alert">{erroLista} <button type="button" className="btn btn-secondary btn-sm" onClick={() => carregar()}>Tentar novamente</button></div>
          ) : (
          <div className="table-scroll" role="region" aria-label="Tabela de ativos" tabIndex={0}><table className="cps-table cps-table-stack">
            <thead>
              <tr><th scope="col">Equipamento</th><th scope="col">Patrimônio</th><th scope="col">Tipo</th><th scope="col">Localização</th><th scope="col">Aquisição</th><th scope="col">Status</th>{podeEditar && <th scope="col">Ações</th>}</tr>
            </thead>
            <tbody>
              {ativosFiltrados.map(a => (
                <tr key={a.id}>
                  <td data-label="Equipamento">{a.nome}</td>
                  <td data-label="Patrimônio">{textoPatrimonio(a)}</td>
                  <td data-label="Tipo">{rotuloTipo(a.tipo)}</td>
                  <td data-label="Localização">{a.local?.nome || '—'}{a.local?.status === 'INATIVO' && ' (inativo)'}</td>
                  <td data-label="Aquisição">{textoData(a)}</td>
                  <td data-label="Status"><span className={`badge badge-${badgeMap[statusCanon(a.status)]}`}>{statusLabel[statusCanon(a.status)]}</span></td>
                  {podeEditar && (
                    <td data-label="Ações">
                      <div className="actions-bar">
                        <button className="btn btn-secondary btn-sm" onClick={() => iniciarEdicao(a)}>Editar</button>
                        <button className="btn btn-danger btn-sm" disabled={['BAIXA', 'INUTILIZADO', 'INATIVO'].includes(a.status)} onClick={() => setAtivoInativar(a)}>Dar baixa</button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {ativos.length === 0 ? (
                <tr><td colSpan={podeEditar ? 7 : 6} className="table-empty-state">Nenhum ativo cadastrado.</td></tr>
              ) : ativosFiltrados.length === 0 && (
                <tr><td colSpan={podeEditar ? 7 : 6} className="table-empty-state">Nenhum ativo corresponde aos filtros.</td></tr>
              )}
            </tbody>
          </table></div>
          )}
        </div>

        {mostrarForm && podeEditar && (
          <div className="card-box ativos-form">
            <h2>{editandoId ? 'Editar Ativo' : 'Cadastrar Ativo'}</h2>
            <hr className="divider" />
            {erro && <div className="alert alert-erro">{erro}</div>}
            {sucesso && <div className="alert alert-sucesso">{sucesso}</div>}
            <form onSubmit={handleSubmit}>
              {editandoId ? (
                <div className="ativos-dados-fixos" aria-label="Dados não editáveis do ativo">
                  <div><strong>Equipamento</strong><span>{ativoEditado?.nome}</span></div>
                  <div><strong>Patrimônio</strong><span>{ativoEditado ? textoPatrimonio(ativoEditado) : '—'}</span></div>
                  <div><strong>Tipo</strong><span>{rotuloTipo(ativoEditado?.tipo)}</span></div>
                  <div><strong>Data de aquisição</strong><span>{ativoEditado ? textoData(ativoEditado) : '—'}</span></div>
                </div>
              ) : (
                <>
                  <div className="form-group">
                    <label htmlFor="ativos-campo-1">Nome do Equipamento</label>
                    <input id="ativos-campo-1" className="form-control" placeholder="Ex: Desktop Dell OptiPlex" value={form.nome} onChange={set('nome')} required />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ativos-patrimonio">Patrimônio</label>
                    <input id="ativos-patrimonio" className="form-control" placeholder="Ex: 001234" value={form.patrimonio} onChange={set('patrimonio')} required={!form.sem_patrimonio} disabled={form.sem_patrimonio} pattern=".*\S.*" title="Informe o patrimônio; espaços em branco não são aceitos." />
                    <label className="check-inline" htmlFor="ativos-sem-patrimonio">
                      <input id="ativos-sem-patrimonio" type="checkbox" checked={form.sem_patrimonio} onChange={e => setForm(f => ({ ...f, sem_patrimonio: e.target.checked, patrimonio: e.target.checked ? '' : f.patrimonio }))} />
                      Não contém
                    </label>
                  </div>
                  <div className="form-group">
                    <label htmlFor="ativos-campo-2">Tipo</label>
                    <SelectComNovo id="ativos-campo-2" value={form.tipo} onChange={v => setForm(f => ({ ...f, tipo: v }))} required rotuloNovo="Novo tipo de equipamento…" placeholderNovo="Nome do novo tipo (ex: Projetor)" maxLength={40} onCriar={criarTipo}>
                      {tiposDisponiveis.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </SelectComNovo>
                  </div>
                  <div className="form-group">
                    <label htmlFor="ativos-campo-4">Data de Aquisição</label>
                    <input id="ativos-campo-4" type="date" className="form-control" value={form.data_aquisicao} onChange={set('data_aquisicao')} required={!form.data_desconhecida} disabled={form.data_desconhecida} />
                    <label className="check-inline" htmlFor="ativos-data-desconhecida">
                      <input id="ativos-data-desconhecida" type="checkbox" checked={form.data_desconhecida} onChange={e => setForm(f => ({ ...f, data_desconhecida: e.target.checked, data_aquisicao: e.target.checked ? '' : f.data_aquisicao }))} />
                      Desconhecido
                    </label>
                  </div>
                </>
              )}
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="ativos-campo-3">Localização</label>
                  <SelectComNovo id="ativos-campo-3" value={form.id_local} onChange={v => setForm(f => ({ ...f, id_local: v }))} required disabled={carregandoLocais || (!!erroLocais && !editandoId)} rotuloNovo="Novo local…" placeholderNovo="Nome do novo local (ex: Biblioteca)" maxLength={80} onCriar={criarLocal}>
                    <option value="">{carregandoLocais ? 'Carregando localizações…' : 'Selecione a localização'}</option>
                    {localAnterior && !locais.some(l => String(l.id) === String(localAnterior.id)) && <option value={String(localAnterior.id)}>{localAnterior.nome} (local atual)</option>}
                    {locais.map(local => <option key={local.id} value={String(local.id)}>{local.nome}</option>)}
                  </SelectComNovo>
                  {erroLocais && <p role="alert">{erroLocais} <button type="button" className="btn btn-secondary btn-sm" onClick={carregarLocais}>Tentar novamente</button></p>}
                  {!carregandoLocais && !erroLocais && locais.length === 0 && <p role="status">Nenhum local ativo cadastrado. Solicite o cadastro ao responsável.</p>}
                </div>
                <div className="form-group">
                  <label htmlFor="ativos-campo-5">Status</label>
                  <select id="ativos-campo-5" className="form-control" value={form.status} onChange={set('status')} required>
                    {statusOpts.map(s => <option key={s} value={s}>{statusLabel[s]}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-secondary" onClick={fecharForm}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={carregandoLocais || (!!erroLocais && !editandoId)}>Salvar Ativo</button>
              </div>
            </form>
            {editandoId && (
              <section className="ativos-historico" aria-labelledby="ativos-historico-titulo">
                <h3 id="ativos-historico-titulo">Histórico do ativo</h3>
                {carregandoHistorico ? <p role="status">Carregando histórico…</p> : erroHistorico ? (
                  <p role="alert">{erroHistorico} <button type="button" className="btn btn-secondary btn-sm" onClick={() => carregarHistorico(editandoId)}>Tentar novamente</button></p>
                ) : historico.length ? (
                  <div className="ch-history" role="list">
                    {historico.map(evento => <div key={evento.id} role="listitem"><p>{evento.comentario}</p><span>{evento.usuario?.nome || 'Sistema'} · {new Date(evento.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span></div>)}
                  </div>
                ) : <p className="ch-muted">Não há histórico para este ativo.</p>}
              </section>
            )}
          </div>
        )}
      </main>
      {ativoInativar && <ConfirmarInativacao titulo="Dar baixa no Ativo" pergunta="Confirma que deseja dar baixa no ativo abaixo?" rotuloEnvio="Registrando…" erroPadrao="Não foi possível dar baixa no ativo. Tente novamente." identificacao={`${ativoInativar.nome} - ${ativoInativar.patrimonio || (ativoInativar.sem_patrimonio ? 'Não contém patrimônio' : 'Sem patrimônio')}`} onConfirmar={inativar} onCancelar={() => setAtivoInativar(null)} focoRetorno={cadastroBotao} />}
    </>
  );
}
