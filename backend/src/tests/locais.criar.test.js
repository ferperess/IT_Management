jest.mock('../prisma', () => ({
  lOCAIS: { findFirst: jest.fn(), create: jest.fn() },
}));

const prisma = require('../prisma');
const { criar } = require('../controllers/locaisController');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

beforeEach(() => {
  jest.clearAllMocks();
  prisma.lOCAIS.findFirst.mockResolvedValue(null);
});

describe('locaisController: criar', () => {
  test('cadastra um novo local com o nome limpo', async () => {
    prisma.lOCAIS.create.mockResolvedValue({ id: 12n, nome: 'Biblioteca Central', status: 'ATIVO' });
    const res = mockRes();
    await criar({ body: { nome: '  Biblioteca   Central ' } }, res);
    expect(prisma.lOCAIS.create).toHaveBeenCalledWith({ data: { nome: 'Biblioteca Central' } });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test.each([undefined, '', '   ', 123])('exige um nome válido: %s', async nome => {
    const res = mockRes();
    await criar({ body: { nome } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(prisma.lOCAIS.create).not.toHaveBeenCalled();
  });

  test('limita o tamanho do nome', async () => {
    const res = mockRes();
    await criar({ body: { nome: 'a'.repeat(81) } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test.each([['ATIVO', 'Este local já está cadastrado.'], ['INATIVO', 'Este local já existe, porém está inativo.']])('rejeita nome repetido (%s)', async (status, erro) => {
    prisma.lOCAIS.findFirst.mockResolvedValue({ id: 1n, nome: 'Sala 7', status });
    const res = mockRes();
    await criar({ body: { nome: 'sala 7' } }, res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ erro });
    expect(prisma.lOCAIS.create).not.toHaveBeenCalled();
  });

  test('trata conflito simultâneo do índice único', async () => {
    prisma.lOCAIS.create.mockRejectedValue({ code: 'P2002' });
    const res = mockRes();
    await criar({ body: { nome: 'Sala 20' } }, res);
    expect(res.status).toHaveBeenCalledWith(409);
  });
});
