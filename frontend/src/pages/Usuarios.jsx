import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ConfirmarInativacao from '../components/ConfirmarInativacao';
import api from '../services/api';
import usePageTitle from '../hooks/usePageTitle';

export default function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [erroLista, setErroLista] = useState('');
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState({ campo: '', dir: '' }); // campo: nome | email | perfil | status; dir: '' | 'asc' | 'desc'
  const [usuarioInativar, setUsuarioInativar] = useState(null);
  const [usuarioReativar, setUsuarioReativar] = useState(null);
  const cadastroBotao = useRef(null);
  const navigate = useNavigate();
  const consultaAtual = useRef(0);

  usePageTitle('Usuários');

  async function carregar(q = '') {
    const consulta = ++consultaAtual.current;
    setCarregandoLista(true); setErroLista('');
    try {
      const { data } = await api.get(`/usuarios${q ? `?busca=${encodeURIComponent(q)}` : ''}`);
      if (consulta === consultaAtual.current) setUsuarios(data);
    } catch {
      if (consulta === consultaAtual.current) setErroLista('Não foi possível carregar os usuários. Tente novamente.');
    } finally {
      if (consulta === consultaAtual.current) setCarregandoLista(false);
    }
  }

  useEffect(() => { carregar(); }, []);

  async function inativar() {
    await api.patch(`/usuarios/${usuarioInativar.id}/inativar`);
    setUsuarios(lista => lista.map(u => u.id === usuarioInativar.id ? { ...u, status: 'INATIVO' } : u));
    setUsuarioInativar(null);
  }

  async function reativar() {
    await api.patch(`/usuarios/${usuarioReativar.id}/reativar`);
    setUsuarios(lista => lista.map(u => u.id === usuarioReativar.id ? { ...u, status: 'ATIVO' } : u));
    setUsuarioReativar(null);
  }

  const perfilLabel = { ADMIN: 'Admin', DIRECTOR: 'Director', USER: 'User' };
  const valorOrdem = { nome: u => u.nome, email: u => u.email, perfil: u => perfilLabel[u.perfil] || u.perfil, status: u => u.status };
  const usuariosOrdenados = ordem.dir
    ? [...usuarios].sort((a, b) => (ordem.dir === 'asc' ? 1 : -1) * String(valorOrdem[ordem.campo](a)).localeCompare(String(valorOrdem[ordem.campo](b)), 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'))
    : usuarios;
  // Cada clique no cabeçalho alterna: crescente → decrescente → padrão.
  const alternarOrdem = campo => setOrdem(o => o.campo !== campo || !o.dir ? { campo, dir: 'asc' } : o.dir === 'asc' ? { campo, dir: 'desc' } : { campo: '', dir: '' });
  const dirDe = campo => ordem.campo === campo ? ordem.dir : '';
  const cabecalhoOrdenavel = (campo, rotulo, titulo) => (
    <th scope="col" aria-sort={dirDe(campo) === 'asc' ? 'ascending' : dirDe(campo) === 'desc' ? 'descending' : 'none'}>
      <button type="button" className="th-ordenar" onClick={() => alternarOrdem(campo)} title={titulo}>{rotulo} <span aria-hidden="true">{dirDe(campo) === 'asc' ? '▲' : dirDe(campo) === 'desc' ? '▼' : '↕'}</span></button>
    </th>
  );

  return (
    <>
      <Navbar />
      <main>
        <div className="card-box">
          <div className="page-header">
            <h1>Gestão de Usuários</h1>
            <button ref={cadastroBotao} className="btn btn-primary" onClick={() => navigate('/usuarios/cadastro')}>
              + Cadastrar Usuário
            </button>
          </div>
          <div className="form-row" style={{ marginBottom: 15 }}>
            <label className="sr-only" htmlFor="usuarios-busca">Buscar usuário por nome ou e-mail</label>
            <input
              id="usuarios-busca"
              className="form-control"
              placeholder="Buscar usuário por nome ou e-mail..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && carregar(busca)}
            />
            <button className="btn btn-secondary" onClick={() => carregar(busca)}>Pesquisar</button>
            <label className="sr-only" htmlFor="usuarios-ordem">Ordenar por tipo de usuário</label>
            <select id="usuarios-ordem" className="form-control usuarios-ordem" value={dirDe('perfil')} onChange={e => setOrdem(e.target.value ? { campo: 'perfil', dir: e.target.value } : { campo: '', dir: '' })}>
              <option value="">Ordenar por tipo: padrão</option>
              <option value="asc">Tipo de usuário: crescente (A → Z)</option>
              <option value="desc">Tipo de usuário: decrescente (Z → A)</option>
            </select>
          </div>
          {carregandoLista ? <p className="list-feedback" role="status">Carregando usuários…</p> : erroLista ? (
            <div className="alert alert-erro" role="alert">{erroLista} <button type="button" className="btn btn-secondary btn-sm" onClick={() => carregar(busca)}>Tentar novamente</button></div>
          ) : (
          <div className="table-scroll" role="region" aria-label="Tabela de usuários" tabIndex={0}><table className="cps-table cps-table-stack">
            <thead>
              <tr>
                {cabecalhoOrdenavel('nome', 'Nome', 'Ordenar por nome')}
                {cabecalhoOrdenavel('email', 'E-mail', 'Ordenar por e-mail')}
                {cabecalhoOrdenavel('perfil', 'Perfil', 'Ordenar por tipo de usuário')}
                {cabecalhoOrdenavel('status', 'Status', 'Ordenar por status')}
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {usuariosOrdenados.map(u => (
                <tr key={u.id}>
                  <td data-label="Nome">{u.nome}</td>
                  <td data-label="E-mail">{u.email}</td>
                  <td data-label="Perfil">{perfilLabel[u.perfil] || u.perfil}</td>
                  <td data-label="Status">
                    <span className={`badge badge-user-status badge-${u.status === 'ATIVO' ? 'ativo' : 'inativo'}`}>
                      {u.status}
                    </span>
                  </td>
                  <td data-label="Ações">
                    <div className="actions-bar">
                      {u.status === 'ATIVO' ? (
                        <>
                          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/usuarios/edicao', { state: { usuarioId: String(u.id) } })}>
                            Editar
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => setUsuarioInativar(u)}>
                            Inativar
                          </button>
                        </>
                      ) : (
                        <button className="btn btn-danger btn-sm" onClick={() => setUsuarioReativar(u)}>
                          Reativar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {usuarios.length === 0 && (
                <tr>
                  <td colSpan={5} className="table-empty-state">
                    Nenhum usuário encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table></div>
          )}
        </div>
      </main>
      {usuarioInativar && <ConfirmarInativacao titulo="Inativar Usuário" pergunta="Confirma que deseja inativar o usuário abaixo?" identificacao={`${usuarioInativar.nome} - ${perfilLabel[usuarioInativar.perfil] || usuarioInativar.perfil}`} onConfirmar={inativar} onCancelar={() => setUsuarioInativar(null)} focoRetorno={cadastroBotao} />}
      {usuarioReativar && <ConfirmarInativacao titulo="Reativar Usuário" pergunta="Confirma que deseja reativar o usuário abaixo?" identificacao={`${usuarioReativar.nome} - ${perfilLabel[usuarioReativar.perfil] || usuarioReativar.perfil}`} rotuloEnvio="Reativando…" erroPadrao="Não foi possível reativar. Tente novamente." onConfirmar={reativar} onCancelar={() => setUsuarioReativar(null)} focoRetorno={cadastroBotao} />}
    </>
  );
}
