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

// Cria uma consulta direto no banco (mais rápido que passar pela API)
async function criarConsultaNoBanco(medicoId, pacienteId, dataHora) {
  return prisma.consulta.create({
    data: { medicoId, pacienteId, dataHora: new Date(dataHora) },
  });
}

// Antes de CADA teste: banco limpo e elenco pronto
beforeEach(async () => {
  await limparBanco();
  cenario = await criarCenario();
});

// No fim de TODOS os testes: fecha a conexão com o banco
afterAll(async () => {
  await fecharConexao();
});

describe('GET /api/consultas (cada um vê o que é seu)', () => {
  beforeEach(async () => {
    // Consulta 1: médico 1 com paciente 1
    await criarConsultaNoBanco(cenario.medico1.id, cenario.paciente1.id, dataFutura(3, 10, 0));
    // Consulta 2: médico 2 com paciente 2
    await criarConsultaNoBanco(cenario.medico2.id, cenario.paciente2.id, dataFutura(3, 11, 0));
  });

  test('paciente vê só as consultas dele', async () => {
    const resposta = await request(app)
      .get('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`);

    expect(resposta.status).toBe(200);
    expect(resposta.body).toHaveLength(1);
    expect(resposta.body[0].pacienteId).toBe(cenario.paciente1.id);
  });

  test('médico vê só a própria agenda, não a do outro médico', async () => {
    const resposta = await request(app)
      .get('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenMedico1}`);

    expect(resposta.status).toBe(200);
    expect(resposta.body).toHaveLength(1);
    expect(resposta.body[0].medicoId).toBe(cenario.medico1.id);
  });

  test('admin vê todas as consultas', async () => {
    const resposta = await request(app)
      .get('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenAdmin}`);

    expect(resposta.status).toBe(200);
    expect(resposta.body).toHaveLength(2);
  });
});

describe('PATCH /api/consultas/:id/cancelar', () => {
  test('o paciente dono cancela e a consulta vira CANCELADA', async () => {
    const consulta = await criarConsultaNoBanco(
      cenario.medico1.id,
      cenario.paciente1.id,
      dataFutura(3, 10, 0)
    );

    const resposta = await request(app)
      .patch(`/api/consultas/${consulta.id}/cancelar`)
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`);

    expect(resposta.status).toBe(200);
    expect(resposta.body.status).toBe('CANCELADA');
  });

  test('outro paciente não pode cancelar e recebe 403', async () => {
    const consulta = await criarConsultaNoBanco(
      cenario.medico1.id,
      cenario.paciente1.id,
      dataFutura(3, 10, 0)
    );

    const resposta = await request(app)
      .patch(`/api/consultas/${consulta.id}/cancelar`)
      .set('Authorization', `Bearer ${cenario.tokenPaciente2}`);

    expect(resposta.status).toBe(403);

    // E a consulta continua AGENDADA no banco
    const noBanco = await prisma.consulta.findUnique({ where: { id: consulta.id } });
    expect(noBanco.status).toBe('AGENDADA');
  });

  test('depois de cancelar, o horário volta a ficar livre', async () => {
    const horario = dataFutura(3, 10, 0);
    const consulta = await criarConsultaNoBanco(cenario.medico1.id, cenario.paciente1.id, horario);

    await request(app)
      .patch(`/api/consultas/${consulta.id}/cancelar`)
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`);

    // Outro paciente marca o mesmo horário com o mesmo médico
    const resposta = await request(app)
      .post('/api/consultas')
      .set('Authorization', `Bearer ${cenario.tokenPaciente2}`)
      .send({ medicoId: cenario.medico1.id, dataHora: horario });

    expect(resposta.status).toBe(201);
  });

  test('cancelar uma consulta que não existe recebe 404', async () => {
    const resposta = await request(app)
      .patch('/api/consultas/999999/cancelar')
      .set('Authorization', `Bearer ${cenario.tokenAdmin}`);

    expect(resposta.status).toBe(404);
  });
});

describe('PATCH /api/consultas/:id/remarcar', () => {
  test('o dono remarca para um horário livre e recebe 200', async () => {
    const consulta = await criarConsultaNoBanco(
      cenario.medico1.id,
      cenario.paciente1.id,
      dataFutura(3, 10, 0)
    );

    const resposta = await request(app)
      .patch(`/api/consultas/${consulta.id}/remarcar`)
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({ dataHora: dataFutura(4, 14, 0) });

    expect(resposta.status).toBe(200);
    expect(new Date(resposta.body.dataHora).getTime()).toBe(
      new Date(dataFutura(4, 14, 0)).getTime()
    );
  });

  test('remarcar para um horário já ocupado pelo mesmo médico recebe 409', async () => {
    const consulta = await criarConsultaNoBanco(
      cenario.medico1.id,
      cenario.paciente1.id,
      dataFutura(3, 10, 0)
    );
    // Outro paciente já ocupa 14h do mesmo médico
    await criarConsultaNoBanco(cenario.medico1.id, cenario.paciente2.id, dataFutura(4, 14, 0));

    const resposta = await request(app)
      .patch(`/api/consultas/${consulta.id}/remarcar`)
      .set('Authorization', `Bearer ${cenario.tokenPaciente1}`)
      .send({ dataHora: dataFutura(4, 14, 0) });

    expect(resposta.status).toBe(409);
  });
});