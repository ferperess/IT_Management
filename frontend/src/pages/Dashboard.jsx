import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import usePageTitle from '../hooks/usePageTitle';
import { GraficoBarras, GraficoRosca, GraficoSerie, BarraEmpilhada, formatarTempo } from '../components/Graficos';

const categoriaLabel = {
  HARDWARE: 'Hardware', SOFTWARE: 'Software', REDE: 'Rede',
  ACESSO: 'Acesso', IMPRESSORA: 'Impressora', AUDIOVISUAL: 'Audiovisual', OUTRO: 'Outro',
};
const prioLabel = { BAIXA: 'Baixa', MEDIA: 'Média', ALTA: 'Alta', CRITICA: 'Crítica' };
const statusLabel = { ABERTO: 'Aberto', EM_ANDAMENTO: 'Em Andamento', AGUARDANDO_USUARIO: 'Aguardando usuário', CONCLUIDO: 'Concluído', CANCELADO: 'Cancelado' };
const statusCor = { ABERTO: '#b7791f', EM_ANDAMENTO: '#215c9c', AGUARDANDO_USUARIO: '#7c5cbf', CONCLUIDO: '#23643b', CANCELADO: '#8a94a3' };
const prioCor = { BAIXA: '#23643b', MEDIA: '#215c9c', ALTA: '#c2670a', CRITICA: '#a31414' };
const slaRotulo = { cumpridos: 'Concluídos no prazo', violados: 'Concluídos fora do prazo', atrasados: 'Pendentes atrasados', no_prazo: 'Pendentes no prazo', pausados: 'Pausados no prazo', sem_prazo: 'SLA não definido', sem_registro: 'Sem data de conclusão', cancelados: 'Cancelados (fora do indicador)' };
const slaCor = { cumpridos: '#23643b', violados: '#a31414', atrasados: '#c2670a', no_prazo: '#215c9c', pausados: '#7c5cbf', sem_prazo: '#8a94a3', sem_registro: '#b9c2cf', cancelados: '#d3d9e1' };
const ativoStatusLabel = { ATIVO: 'Ativo', MANUTENCAO: 'Em Manutenção', BAIXA: 'Baixa', INUTILIZADO: 'Inutilizado' };
const ativoStatusCor = { ATIVO: '#23643b', MANUTENCAO: '#c2670a', BAIXA: '#8a94a3', INUTILIZADO: '#a31414' };
const tipoAtivoLabel = { COMPUTADOR: 'Desktop / Computador', NOTEBOOK: 'Notebook', IMPRESSORA: 'Impressora', SERVIDOR: 'Servidor', REDE: 'Rede (Switch/Roteador)', MONITOR: 'Monitor', PERIFERICO: 'Periférico', OUTRO: 'Outro' };
const totalDe = (lista, chave, valor) => lista.find(r => r[chave] === valor)?.total ?? 0;

const hoje = new Date();
const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().split('T')[0];
const hoje_str = hoje.toISOString().split('T')[0];
const formatarHoras = horas => horas == null ? '—' : `${horas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;

export default function Dashboard() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const podeVerRelatorios = ['ADMIN', 'DIRECTOR'].includes(usuario?.perfil);
  const abrirFormularioChamado = () => navigate('/chamados', { state: { abrirNovoChamado: true } });

  const [stats, setStats] = useState({ abertos: 0, andamento: 0, totalAtivos: 0, aguardando: 0, tempoMedioAtendimentoHoras: null, tempoMedioResolucaoHoras: null });
  const [relatorios, setRelatorios] = useState(null);
  const [modoPeriodo, setModoPeriodo] = useState(null);
  const [dataInicio, setDataInicio] = useState(primeiroDiaMes);
  const [dataFim, setDataFim] = useState(hoje_str);
  const [carregandoRel, setCarregandoRel] = useState(false);
  const [erroRelatorio, setErroRelatorio] = useState('');
  const [erroResumo, setErroResumo] = useState('');
  const [carregandoResumo, setCarregandoResumo] = useState(true);

  usePageTitle('Home');

  const carregarResumo = useCallback(async () => {
    setErroResumo('');
    setCarregandoResumo(true);
    try {
      const { data } = await api.get('/dashboard');
      setStats(data);
    } catch {
      setErroResumo('Não foi possível carregar o resumo do painel. Os valores abaixo podem estar incompletos.');
    } finally {
      setCarregandoResumo(false);
    }
  }, []);

  useEffect(() => { carregarResumo(); }, [carregarResumo]);
  const valorResumo = valor => (erroResumo ? '—' : valor);

  async function carregarRelatorios(modo = modoPeriodo) {
    setCarregandoRel(true);
    setErroRelatorio('');
    try {
      const filtroPeriodo = modo === 'especifico' ? `?dataInicio=${dataInicio}&dataFim=${dataFim}` : '';
      const { data } = await api.get(`/relatorios${filtroPeriodo}`);
      setRelatorios(data);
    } catch {
      setRelatorios(null);
      setErroRelatorio('Não foi possível gerar o relatório. Tente novamente.');
    } finally {
      setCarregandoRel(false);
    }
  }

  function alterarModoPeriodo(modo) {
    if (modo === modoPeriodo && modo !== 'geral') return;
    setModoPeriodo(modo);
    setRelatorios(null);
    setErroRelatorio('');
    if (modo === 'geral') carregarRelatorios('geral');
  }

  return (
    <>
      <Navbar />
      <main>
        <div className="dashboard-greeting">
          <h1>
            Olá, <strong>{usuario?.nome}</strong>!
          </h1>
        </div>

        {erroResumo && (
          <div className="alert alert-erro" role="alert">
            {erroResumo}{' '}
            <button type="button" className="btn btn-secondary btn-sm" onClick={carregarResumo} disabled={carregandoResumo}>
              {carregandoResumo ? 'Carregando...' : 'Tentar novamente'}
            </button>
          </div>
        )}

        {/* Cards resumo */}
        <div className="cards-grid dashboard-ticket-cards" aria-busy={carregandoResumo}>
          <div className="card destaque">
            <div className="card-title">Chamados Abertos</div>
            <div className="card-value">{valorResumo(stats.abertos)}</div>
          </div>
          <div className="card">
            <div className="card-title">Em Andamento</div>
            <div className="card-value">{valorResumo(stats.andamento ?? 0)}</div>
          </div>
          <div className="card">
            <div className="card-title">Aguardando usuário</div>
            <div className="card-value">{valorResumo(stats.aguardando ?? 0)}</div>
          </div>
        </div>
        {podeVerRelatorios && (
          <div className="cards-grid dashboard-sla-cards">
            <div className="card">
              <div className="card-title">Tempo médio até primeiro atendimento (SLA)</div>
              <div className="card-value">{erroResumo ? '—' : formatarHoras(stats.tempoMedioAtendimentoHoras)}</div>
            </div>
            <div className="card">
              <div className="card-title">Tempo médio de resolução (SLA)</div>
              <div className="card-value">{erroResumo ? '—' : formatarHoras(stats.tempoMedioResolucaoHoras)}</div>
            </div>
          </div>
        )}

        {/* Ações rápidas */}
        {podeVerRelatorios && (
        <div className="quick-actions">
          <h2>Ações Rápidas</h2>
          <div className="btn-group">
            <button className="btn btn-primary" onClick={abrirFormularioChamado}>+ Abrir Novo Chamado</button>
            <button className="btn btn-secondary" onClick={() => navigate('/chamados')}>Chamados</button>
            {usuario?.perfil === 'ADMIN' && <button className="btn btn-secondary" onClick={() => navigate('/usuarios')}>Usuários</button>}
            <button className="btn btn-secondary" onClick={() => navigate('/ativos')}>Consultar Ativos</button>
            <button className="btn btn-secondary" onClick={() => navigate('/documentacao')}>Base de Conhecimento</button>
          </div>
        </div>
        )}
        {!podeVerRelatorios && (
          <button className="btn btn-primary dashboard-new-ticket" onClick={abrirFormularioChamado}>+ Abrir Novo Chamado</button>
        )}

        {/* Relatórios gerenciais — perfis Admin e Director */}
        {podeVerRelatorios && (
          <div className="card-box reports-panel">
            <div className="page-header">
              <h2>Relatórios Gerenciais</h2>
            </div>

            {/* Filtro de período */}
            <div className="form-row report-filters" style={{ marginBottom: 20, alignItems: 'flex-end' }}>
              <div className="form-group report-period-group">
                <span className="report-period-label">Período do relatório</span>
                <div className="report-period-mode" role="group" aria-label="Período do relatório">
                  <button type="button" className={`btn ${modoPeriodo === 'geral' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={modoPeriodo === 'geral'} disabled={carregandoRel} onClick={() => alterarModoPeriodo('geral')}>Todo o período</button>
                  <button type="button" className={`btn ${modoPeriodo === 'especifico' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={modoPeriodo === 'especifico'} disabled={carregandoRel} onClick={() => alterarModoPeriodo('especifico')}>Período específico</button>
                </div>
              </div>
              {modoPeriodo === 'especifico' && <>
                <div className="form-group" style={{ flex: 1 }}>
                  <label htmlFor="dashboard-campo-1">Data Início</label>
                  <input id="dashboard-campo-1" type="date" className="form-control" value={dataInicio} onChange={e => setDataInicio(e.target.value)} />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label htmlFor="dashboard-campo-2">Data Fim</label>
                  <input id="dashboard-campo-2" type="date" className="form-control" value={dataFim} onChange={e => setDataFim(e.target.value)} />
                </div>
              </>}
              {modoPeriodo === 'especifico' && <div className="form-group" style={{ flex: 'none' }}>
                <button className="btn btn-primary" onClick={() => carregarRelatorios('especifico')} disabled={carregandoRel}>
                  {carregandoRel ? 'Carregando...' : 'Filtrar'}
                </button>
              </div>}
            </div>

            {relatorios && (
              <>
                {(() => {
                  const concluidos = totalDe(relatorios.porStatus, 'status', 'CONCLUIDO');
                  const pendentes = ['ABERTO', 'EM_ANDAMENTO', 'AGUARDANDO_USUARIO'].reduce((soma, st) => soma + totalDe(relatorios.porStatus, 'status', st), 0);
                  const sla = relatorios.sla || {};
                  const baseSla = (sla.cumpridos ?? 0) + (sla.violados ?? 0);
                  const total = relatorios.totalPeriodo;
                  return (
                    <div className="report-kpis">
                      <div className="report-kpi"><span>Chamados no período</span><strong>{total}</strong></div>
                      <div className="report-kpi"><span>Concluídos</span><strong>{concluidos}</strong><small>{total ? `${Math.round(concluidos / total * 100)}% do total` : 'Sem chamados'}</small></div>
                      <div className="report-kpi"><span>Em aberto</span><strong>{pendentes}</strong><small>{sla.atrasados ? `${sla.atrasados} com SLA atrasado` : 'Nenhum com SLA atrasado'}</small></div>
                      <div className="report-kpi"><span>SLA de resolução cumprido</span><strong>{baseSla ? `${Math.round(sla.cumpridos / baseSla * 100)}%` : '—'}</strong><small>{baseSla ? `${sla.cumpridos} de ${baseSla} concluídos` : 'Sem chamados concluídos com prazo'}</small></div>
                    </div>
                  );
                })()}

                <section className="report-section report-section-wide">
                  <h3>Chamados ao longo do tempo</h3>
                  <p className="report-note">{relatorios.serie?.granularidade === 'mes' ? 'Agrupado por mês.' : 'Agrupado por dia.'} Concluídos são contados na data de conclusão.</p>
                  <GraficoSerie pontos={relatorios.serie?.pontos || []} granularidade={relatorios.serie?.granularidade} vazio="Nenhum chamado no período." />
                </section>

                <div className="report-chart-grid">
                  <section className="report-section">
                    <h3>Por status</h3>
                    <GraficoRosca centro="chamados" vazio="Nenhum chamado no período." dados={relatorios.porStatus.map(r => ({ rotulo: statusLabel[r.status] || r.status, valor: r.total, cor: statusCor[r.status] || '#8a94a3' }))} />
                  </section>
                  <section className="report-section">
                    <h3>Por prioridade</h3>
                    <GraficoBarras vazio="Nenhum chamado no período." dados={['CRITICA', 'ALTA', 'MEDIA', 'BAIXA'].filter(p => totalDe(relatorios.porPrioridade, 'prioridade', p) > 0).map(p => ({ rotulo: prioLabel[p], valor: totalDe(relatorios.porPrioridade, 'prioridade', p), cor: prioCor[p] }))} />
                  </section>
                  <section className="report-section">
                    <h3>Por categoria</h3>
                    <GraficoBarras vazio="Nenhum chamado no período." dados={relatorios.porCategoria.map(r => ({ rotulo: categoriaLabel[r.categoria] || r.categoria, valor: r.total }))} />
                  </section>
                </div>

                <section className="report-section report-sla">
                  <h3>SLA de resolução no período</h3>
                  <BarraEmpilhada vazio="Nenhum chamado no período." dados={Object.keys(slaRotulo).map(k => ({ rotulo: slaRotulo[k], valor: relatorios.sla?.[k] ?? 0, cor: slaCor[k] }))} />
                </section>

                <div className="report-chart-grid">
                  <section className="report-section">
                    <h3>Chamados por localização</h3>
                    <GraficoBarras cor="#2b7a78" vazio="Nenhum chamado no período." dados={(relatorios.porLocal || []).map(r => ({ rotulo: r.local, valor: r.total }))} />
                  </section>
                  <section className="report-section">
                    <h3>Top 5 ativos com mais chamados</h3>
                    <GraficoBarras cor="#5b4b8a" vazio="Nenhum chamado vinculado a ativo." dados={relatorios.rankingAtivos.map(r => ({ rotulo: r.nome, extra: tipoAtivoLabel[r.tipo] || r.tipo, valor: r.total_chamados }))} />
                  </section>
                  <section className="report-section">
                    <h3>Tempo médio de resolução por técnico</h3>
                    <p className="report-note">Horas corridas entre abertura e conclusão, incluindo esperas. Chamados sem data de conclusão não entram na média.</p>
                    <GraficoBarras vazio="Nenhum chamado concluído com técnico atribuído no período." formatar={formatarTempo} dados={relatorios.tempoMedioPorTecnico.map(t => ({ rotulo: t.tecnico, extra: `${t.chamados_concluidos} concluído(s)`, valor: t.tempo_medio_horas }))} />
                  </section>
                </div>

                {relatorios.ativos && <section className="report-section report-section-wide">
                  <h3>Parque de ativos (situação atual)</h3>
                  <p className="report-note">Não depende do período escolhido. {relatorios.ativos.semPatrimonio} sem patrimônio · {relatorios.ativos.dataDesconhecida} com data de aquisição desconhecida.</p>
                  <div className="report-chart-grid">
                    <GraficoRosca centro="ativos" vazio="Nenhum ativo cadastrado." dados={['ATIVO', 'MANUTENCAO', 'BAIXA', 'INUTILIZADO'].map(st => ({ rotulo: ativoStatusLabel[st], valor: totalDe(relatorios.ativos.porStatus, 'status', st), cor: ativoStatusCor[st] }))} />
                    <GraficoBarras cor="#5b4b8a" vazio="Nenhum ativo cadastrado." dados={relatorios.ativos.porTipo.map(r => ({ rotulo: tipoAtivoLabel[r.tipo] || r.tipo, valor: r.total }))} />
                  </div>
                </section>}
              </>
            )}

            {carregandoRel && <p className="report-empty" role="status">Gerando relatório...</p>}
            {!relatorios && !carregandoRel && modoPeriodo === null && <p className="report-empty">Escolha um período para visualizar o relatório.</p>}
            {!relatorios && !carregandoRel && modoPeriodo === 'especifico' && !erroRelatorio && <p className="report-empty">Ajuste as datas e clique em Filtrar.</p>}
            {erroRelatorio && <p className="report-empty" role="alert">{erroRelatorio}</p>}
          </div>
        )}
      </main>
    </>
  );
}