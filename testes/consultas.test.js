const request = require('supertest');
const app = require('../app');
const prisma = require('../lib/prisma');
const {
  limparBanco,
  fecharConexao,
  dataFutura,
  criarCenario,
} = require('./ajudantes');

let cenario;

// Antes de CADA teste: banco limpo e elenco pronto
beforeEach(async () => {
  await limparBanco();
  cenario = await criarCenario();
});

// No fim de TODOS os testes: fecha a conexão com o banco
afterAll(async () => {
  await fecharConexao();
});

describe('POST /api/consultas', () => {
  test('paciente cria consulta e recebe 201', async () => {
    const resposta = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({
        medicoId: cenario.medico1.id,
        dataHora: dataFutura(3, 10, 0),
      });

    expect(resposta.status).toBe(201);
    expect(resposta.body.status).toBe('AGENDADA');
    expect(resposta.body.pacienteId).toBe(cenario.paciente1.id);
  });

  test('paciente não consegue marcar em nome de outro (pacienteId do corpo é ignorado)', async () => {
    const resposta = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({
        medicoId: cenario.medico1.id,
        pacienteId: cenario.paciente2.id,
        dataHora: dataFutura(3, 10, 0),
      });

    expect(resposta.status).toBe(201);
    // Ficou no nome de quem está logado (paciente 1), não do paciente 2
    expect(resposta.body.pacienteId).toBe(cenario.paciente1.id);
  });

  test('admin cria consulta informando o pacienteId e recebe 201', async () => {
    const resposta = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenAdmin}`)
      .send({
        medicoId: cenario.medico1.id,
        pacienteId: cenario.paciente2.id,
        dataHora: dataFutura(3, 10, 0),
      });

    expect(resposta.status).toBe(201);
    expect(resposta.body.pacienteId).toBe(cenario.paciente2.id);
  });

  test('mesmo médico no mesmo horário recebe 409', async () => {
    const horario = dataFutura(3, 10, 0);

    // Preparar: o primeiro paciente ocupa o horário
    await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({ medicoId: cenario.medico1.id, dataHora: horario });

    // Agir: o segundo paciente tenta o mesmo horário com o mesmo médico
    const resposta = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente2}`)
      .send({ medicoId: cenario.medico1.id, dataHora: horario });

    expect(resposta.status).toBe(409);
  });

  test('médicos diferentes podem ter consulta no mesmo horário', async () => {
    const horario = dataFutura(3, 10, 0);

    await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({ medicoId: cenario.medico1.id, dataHora: horario });

    const resposta = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente2}`)
      .send({ medicoId: cenario.medico2.id, dataHora: horario });

    expect(resposta.status).toBe(201);
  });

  test('horário fora do expediente (7h e 18h) recebe 400', async () => {
    const cedo = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({ medicoId: cenario.medico1.id, dataHora: dataFutura(3, 7, 0) });

    const tarde = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({ medicoId: cenario.medico1.id, dataHora: dataFutura(3, 18, 0) });

    expect(cedo.status).toBe(400);
    expect(tarde.status).toBe(400);

    // E nada foi gravado no banco
    const total = await prisma.consulta.count();
    expect(total).toBe(0);
  });
});