const request = require('supertest');
const app = require('../app');
const {
  limparBanco,
  fecharConexao,
  dataFutura,
  criarCenario,
} = require('./ajudantes');

let cenario;

// Antes de CADA teste: banco limpo e elenco pronto (admin, médicos, pacientes)
beforeEach(async () => {
  await limparBanco();
  cenario = await criarCenario();
});

// No fim de TODOS os testes: fecha a conexão com o banco
afterAll(async () => {
  await fecharConexao();
});

describe('Permissões de especialidades', () => {
  test('retorna 401 sem token', async () => {
    const resposta = await request(app)
      .post('/api/especialidades')
      .send({ nome: 'Dermatologia' });

    expect(resposta.status).toBe(401);
  });

  test('retorna 403 quando um paciente tenta criar', async () => {
    const resposta = await request(app)
      .post('/api/especialidades')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({ nome: 'Dermatologia' });

    expect(resposta.status).toBe(403);
  });

  test('retorna 403 quando um médico tenta criar', async () => {
    const resposta = await request(app)
      .post('/api/especialidades')
      .set('Authorization', `Bearer ${cenario.tokenMedico1}`)
      .send({ nome: 'Dermatologia' });

    expect(resposta.status).toBe(403);
  });

  test('retorna 201 quando um admin cria', async () => {
    const resposta = await request(app)
      .post('/api/especialidades')
      .set('Authorization', `Bearer ${cenario.tokenAdmin}`)
      .send({ nome: 'Dermatologia' });

    expect(resposta.status).toBe(201);
  });

  test('retorna 200 quando um paciente lista (qualquer logado pode)', async () => {
    const resposta = await request(app)
      .get('/api/especialidades')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`);

    expect(resposta.status).toBe(200);
  });
});

describe('Permissões de consultas', () => {
  test('retorna 403 quando um médico tenta marcar consulta', async () => {
    const resposta = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenMedico1}`)
      .send({
        medicoId: cenario.medico1.id,
        dataHora: dataFutura(3, 10, 0),
      });

    expect(resposta.status).toBe(403);
  });
});