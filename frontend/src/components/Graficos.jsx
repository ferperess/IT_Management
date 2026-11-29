// Gráficos leves em SVG/CSS (sem bibliotecas). Os números ficam sempre visíveis como texto, sem depender só da cor.

export const formatarTempo = horas => horas == null ? '—' : horas < 1 ? `${Math.round(horas * 60)} min` : `${horas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
const percentual = (valor, total) => total ? `${Math.round(valor / total * 100)}%` : '0%';

export function GraficoBarras({ dados, formatar = v => v, cor = '#215c9c', vazio = 'Sem dados no período.' }) {
  if (!dados.length) return <p className="report-empty">{vazio}</p>;
  const max = Math.max(...dados.map(d => d.valor), 0) || 1;
  return <ul className="graf-barras">
    {dados.map(d => <li key={d.rotulo}>
      <span className="graf-barra-rotulo" title={d.rotulo}>{d.rotulo}{d.extra && <small>{d.extra}</small>}</span>
      <span className="graf-barra-trilho" aria-hidden="true"><span className="graf-barra-preenchimento" style={{ width: `${Math.max(d.valor / max * 100, d.valor > 0 ? 2 : 0)}%`, background: d.cor || cor }} /></span>
      <span className="graf-barra-valor">{formatar(d.valor)}</span>
    </li>)}
  </ul>;
}

export function GraficoRosca({ dados, centro = 'total', vazio = 'Sem dados no período.' }) {
  const total = dados.reduce((soma, d) => soma + d.valor, 0);
  if (!total) return <p className="report-empty">{vazio}</p>;
  let acumulado = 0;
  return <div className="graf-rosca">
    <svg viewBox="0 0 42 42" className="graf-rosca-svg" aria-hidden="true" focusable="false">
      <g transform="rotate(-90 21 21)">
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#e6ebf2" strokeWidth="6" />
      {dados.filter(d => d.valor > 0).map(d => {
        const parte = d.valor / total * 100;
        const circulo = <circle key={d.rotulo} cx="21" cy="21" r="15.9155" fill="none" stroke={d.cor} strokeWidth="6" strokeDasharray={`${parte} ${100 - parte}`} strokeDashoffset={-acumulado} />;
        acumulado += parte;
        return circulo;
      })}
      </g>
      <text x="21" y="22" textAnchor="middle" fontSize="7" fontWeight="700" fill="#17212f">{total}</text>
      <text x="21" y="27" textAnchor="middle" fontSize="2.8" fill="#526071">{centro}</text>
    </svg>
    <ul className="graf-legenda">
      {dados.map(d => <li key={d.rotulo}><span className="graf-ponto" style={{ background: d.cor }} aria-hidden="true" /><span>{d.rotulo}</span><strong>{d.valor}</strong><small>{percentual(d.valor, total)}</small></li>)}
    </ul>
  </div>;
}

export function BarraEmpilhada({ dados, vazio = 'Sem dados no período.' }) {
  const total = dados.reduce((soma, d) => soma + d.valor, 0);
  if (!total) return <p className="report-empty">{vazio}</p>;
  return <div className="graf-empilhada-caixa">
    <div className="graf-empilhada" aria-hidden="true">
      {dados.filter(d => d.valor > 0).map(d => <span key={d.rotulo} title={`${d.rotulo}: ${d.valor}`} style={{ flexGrow: d.valor, background: d.cor }} />)}
    </div>
    <ul className="graf-legenda graf-legenda-colunas">
      {dados.map(d => <li key={d.rotulo}><span className="graf-ponto" style={{ background: d.cor }} aria-hidden="true" /><span>{d.rotulo}</span><strong>{d.valor}</strong><small>{percentual(d.valor, total)}</small></li>)}
    </ul>
  </div>;
}

const rotuloPonto = (chave, granularidade) => granularidade === 'mes' ? `${chave.slice(5, 7)}/${chave.slice(0, 4)}` : chave.slice(8, 10) + '/' + chave.slice(5, 7);

// Linhas: chamados abertos e concluídos ao longo do período.
export function GraficoSerie({ pontos, granularidade, vazio = 'Sem dados no período.' }) {
  if (!pontos.length) return <p className="report-empty">{vazio}</p>;
  const L = 640, A = 240, mE = 36, mD = 12, mT = 12, mB = 30;
  const maximoBruto = Math.max(...pontos.flatMap(p => [p.abertos, p.concluidos]), 1);
  const passo = Math.max(1, Math.ceil(maximoBruto / 4));
  const topo = passo * 4;
  const x = i => mE + (pontos.length === 1 ? (L - mE - mD) / 2 : i * (L - mE - mD) / (pontos.length - 1));
  const y = v => mT + (A - mT - mB) * (1 - v / topo);
  const linha = campo => pontos.map((p, i) => `${x(i).toFixed(1)},${y(p[campo]).toFixed(1)}`).join(' ');
  const cada = Math.max(1, Math.ceil(pontos.length / 8));
  const totalAbertos = pontos.reduce((s, p) => s + p.abertos, 0);
  const totalConcluidos = pontos.reduce((s, p) => s + p.concluidos, 0);
  const series = [['abertos', 'Abertos', '#215c9c'], ['concluidos', 'Concluídos', '#23643b']];
  return <div className="graf-serie">
    <ul className="graf-legenda graf-legenda-linha">
      {series.map(([campo, nome, cor]) => <li key={campo}><span className="graf-ponto" style={{ background: cor }} aria-hidden="true" /><span>{nome}</span><strong>{campo === 'abertos' ? totalAbertos : totalConcluidos}</strong></li>)}
    </ul>
    <div className="graf-serie-rolagem">
      <svg viewBox={`0 0 ${L} ${A}`} className="graf-serie-svg" role="img" aria-label={`Chamados ${granularidade === 'mes' ? 'por mês' : 'por dia'}: ${totalAbertos} abertos e ${totalConcluidos} concluídos no período.`}>
        {[0, 1, 2, 3, 4].map(n => <g key={n}>
          <line x1={mE} x2={L - mD} y1={y(n * passo)} y2={y(n * passo)} stroke="#e3e7ee" />
          <text x={mE - 6} y={y(n * passo) + 3} textAnchor="end" fontSize="10" fill="#526071">{n * passo}</text>
        </g>)}
        {pontos.map((p, i) => i % cada === 0 && <text key={p.chave} x={x(i)} y={A - 10} textAnchor="middle" fontSize="10" fill="#526071">{rotuloPonto(p.chave, granularidade)}</text>)}
        {series.map(([campo, , cor]) => <g key={campo}>
          <polyline points={linha(campo)} fill="none" stroke={cor} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          {pontos.length <= 31 && pontos.map((p, i) => <circle key={p.chave} cx={x(i)} cy={y(p[campo])} r="3" fill={cor}><title>{`${rotuloPonto(p.chave, granularidade)}: ${p[campo]} ${campo}`}</title></circle>)}
        </g>)}
      </svg>
    </div>
  </div>;
}
