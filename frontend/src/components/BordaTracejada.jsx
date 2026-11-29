// Borda tracejada que "caminha" no sentido horário (a animação está no index.css, classe .ch-ants).
// O elemento pai precisa ter position: relative. A cor vem de --ch-cor (cor da coluna) e, com `coluna`,
// o topo da linha fica escondido atrás da faixa colorida da coluna.
export default function BordaTracejada({ raio = 8, coluna = false }) {
  return <svg className={`ch-ants${coluna ? ' ch-ants-coluna' : ''}`} aria-hidden="true" focusable="false"><rect x="0" y="0" width="100%" height="100%" rx={raio} ry={raio} /></svg>;
}
