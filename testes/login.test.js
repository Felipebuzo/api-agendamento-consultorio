const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../app');
const prisma = require('../lib/prisma');
const { limparBanco, fecharConexao } = require('./ajudantes');

// Antes de CADA teste: esvazia o banco e cria um usuário conhecido
beforeEach(async () => {
  await limparBanco();

  const senhaHash = await bcrypt.hash('senha123', 10);
  await prisma.usuario.create({
    data: {
      nome: 'Usuário de Teste',
      email: 'usuario@teste.com',
      senhaHash,
      role: 'ADMIN',
    },
  });
});

// No final dos testes: fecha a conexão com o banco
afterAll(async () => {
  await fecharConexao();
});

describe('POST /api/login', () => {
  test('retorna 200 e um token com email e senha corretos', async () => {
    const resposta = await request(app)
      .post('/api/login')
      .send({ email: 'usuario@teste.com', senha: 'senha123' });

    expect(resposta.status).toBe(200);
    expect(resposta.body.token).toBeDefined();
  });

  test('retorna 401 com senha errada', async () => {
    const resposta = await request(app)
      .post('/api/login')
      .send({ email: 'usuario@teste.com', senha: 'senhaerrada' });

    expect(resposta.status).toBe(401);
  });

  test('retorna 400 com dados inválidos', async () => {
    const resposta = await request(app)
      .post('/api/login')
      .send({ email: 'isso-nao-e-um-email', senha: 'senha123' });

    expect(resposta.status).toBe(400);
  });
});