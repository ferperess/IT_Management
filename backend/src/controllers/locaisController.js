const prisma = require('../prisma');

async function listar(req, res) {
  try {
    const locais = await prisma.lOCAIS.findMany({ where: { status: 'ATIVO' }, orderBy: { nome: 'asc' } });
    res.json(locais);
  } catch {
    res.status(500).json({ erro: 'Erro ao listar locais.' });
  }
}

async function criar(req, res) {
  try {
    const { nome } = req.body || {};
    if (typeof nome !== 'string') return res.status(400).json({ erro: 'Informe o nome do local.' });
    const nomeLimpo = nome.trim().replace(/\s+/g, ' ');
    if (!nomeLimpo) return res.status(400).json({ erro: 'Informe o nome do local.' });
    if (nomeLimpo.length > 80) return res.status(400).json({ erro: 'O nome do local deve ter no máximo 80 caracteres.' });

    const existente = await prisma.lOCAIS.findFirst({ where: { nome: { equals: nomeLimpo, mode: 'insensitive' } } });
    if (existente) {
      return res.status(409).json({ erro: existente.status === 'ATIVO' ? 'Este local já está cadastrado.' : 'Este local já existe, porém está inativo.' });
    }
    const local = await prisma.lOCAIS.create({ data: { nome: nomeLimpo } });
    res.status(201).json(local);
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ erro: 'Este local já está cadastrado.' });
    res.status(500).json({ erro: 'Erro ao cadastrar local.' });
  }
}

module.exports = { listar, criar };
