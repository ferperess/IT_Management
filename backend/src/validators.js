// Regras de negócio centralizadas

const PERFIS_VALIDOS = ['USER', 'DIRECTOR', 'ADMIN'];
const STATUS_USUARIO_VALIDOS = ['ATIVO', 'INATIVO'];
// Status de ativos: Ativo, Em Manutenção, Baixa e Inutilizado.
// Valores antigos continuam aceitos e são convertidos: EM_MANUTENCAO -> MANUTENCAO e INATIVO -> BAIXA.
const STATUS_ATIVO_VALIDOS = ['ATIVO', 'MANUTENCAO', 'BAIXA', 'INUTILIZADO'];
const STATUS_ATIVO_ALIASES = { EM_MANUTENCAO: 'MANUTENCAO', INATIVO: 'BAIXA' };
const normalizarStatusAtivo = status => STATUS_ATIVO_ALIASES[status] || status;

// Tipos padrão de equipamento. Tipos novos também são aceitos (texto livre validado por normalizarTipoAtivo).
const TIPOS_ATIVO_VALIDOS = ['COMPUTADOR', 'NOTEBOOK', 'IMPRESSORA', 'SERVIDOR', 'REDE', 'MONITOR', 'PERIFERICO', 'OUTRO'];
const ROTULOS_TIPO_ATIVO = {
  COMPUTADOR: 'Desktop / Computador', NOTEBOOK: 'Notebook', IMPRESSORA: 'Impressora', SERVIDOR: 'Servidor',
  REDE: 'Rede (Switch/Roteador)', MONITOR: 'Monitor', PERIFERICO: 'Periférico', OUTRO: 'Outro',
};
const MENSAGEM_TIPO_INVALIDO = 'Tipo inválido. Use de 2 a 40 caracteres (letras, números, espaço e - . / ( ) & +).';
// Retorna o tipo padronizado (código padrão ou nome novo já limpo) ou null se for inválido.
function normalizarTipoAtivo(tipo) {
  if (typeof tipo !== 'string') return null;
  const limpo = tipo.trim().replace(/\s+/g, ' ');
  if (!limpo) return null;
  if (TIPOS_ATIVO_VALIDOS.includes(limpo)) return limpo;
  const chave = limpo.toLocaleLowerCase('pt-BR');
  const padrao = TIPOS_ATIVO_VALIDOS.find(codigo => codigo.toLowerCase() === chave || ROTULOS_TIPO_ATIVO[codigo].toLocaleLowerCase('pt-BR') === chave);
  if (padrao) return padrao;
  if (limpo.length < 2 || limpo.length > 40 || !/^[\p{L}\p{N}][\p{L}\p{N} ./()&+-]*$/u.test(limpo)) return null;
  return limpo;
}
const STATUS_CHAMADO_VALIDOS = ['ABERTO', 'EM_ANDAMENTO', 'AGUARDANDO_USUARIO', 'CONCLUIDO', 'CANCELADO'];
const PRIORIDADES_VALIDAS = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'];
const CATEGORIAS_VALIDAS = ['HARDWARE', 'SOFTWARE', 'REDE', 'ACESSO', 'IMPRESSORA', 'AUDIOVISUAL', 'OUTRO'];
const SENHA_MIN_CARACTERES = 12;
const SENHA_MAX_CARACTERES = 18;

// Fluxo de status permitido para chamados.
// É possível voltar etapas e reabrir chamados concluídos ou cancelados (ex.: encerrado por engano).
const TRANSICOES_STATUS = {
  ABERTO: ['EM_ANDAMENTO', 'CANCELADO'],
  EM_ANDAMENTO: ['ABERTO', 'AGUARDANDO_USUARIO', 'CONCLUIDO', 'CANCELADO'],
  AGUARDANDO_USUARIO: ['ABERTO', 'EM_ANDAMENTO', 'CANCELADO'],
  CONCLUIDO: ['ABERTO', 'EM_ANDAMENTO'],
  CANCELADO: ['ABERTO', 'EM_ANDAMENTO'],
};

function validarEmail(email) {
  if (typeof email !== 'string' || email.length > 254) return false;
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
}

function validarSenha(senha) {
  return typeof senha === 'string'
    && senha.length >= SENHA_MIN_CARACTERES
    && senha.length <= SENHA_MAX_CARACTERES;
}

function validarTransicaoStatus(statusAtual, statusNovo) {
  const permitidos = TRANSICOES_STATUS[statusAtual] || [];
  return permitidos.includes(statusNovo);
}

function validarDataPassada(data) {
  return new Date(data) <= new Date();
}

module.exports = {
  PERFIS_VALIDOS,
  STATUS_USUARIO_VALIDOS,
  STATUS_ATIVO_VALIDOS,
  normalizarStatusAtivo,
  TIPOS_ATIVO_VALIDOS,
  normalizarTipoAtivo,
  MENSAGEM_TIPO_INVALIDO,
  STATUS_CHAMADO_VALIDOS,
  PRIORIDADES_VALIDAS,
  CATEGORIAS_VALIDAS,
  SENHA_MIN_CARACTERES,
  SENHA_MAX_CARACTERES,
  TRANSICOES_STATUS,
  validarEmail,
  validarSenha,
  validarTransicaoStatus,
  validarDataPassada,
};
