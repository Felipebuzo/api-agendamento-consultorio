const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');

// Esvazia as tabelas do banco de TESTE, de trás para frente
// (quem depende dos outros é apagado primeiro)
async function limparBanco() {
  await prisma.consulta.deleteMany();
  await prisma.medico.deleteMany();
  await prisma.paciente.deleteMany();
  await prisma.especialidade.deleteMany();
  await prisma.usuario.deleteMany();
}

// Desliga a conexão com o banco no fim dos testes
async function fecharConexao() {
  await prisma.$disconnect();
}

// Gera uma data no formato "AAAA-MM-DDTHH:MM:00" daqui a N dias a partir de HOJE.
// Montamos o texto na mão (sem toISOString) para não virar o dia errado por causa do fuso.
function dataFutura(diasAFrente, hora = 10, minuto = 0) {
  const data = new Date();
  data.setDate(data.getDate() + diasAFrente);

  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  const hh = String(hora).padStart(2, '0');
  const mm = String(minuto).padStart(2, '0');

  return `${ano}-${mes}-${dia}T${hh}:${mm}:00`;
}

// Gera um token JWT igual ao do login, direto com o JWT_SECRET do .env.test
function gerarToken(usuario) {
  return jwt.sign(
    { id: usuario.id, role: usuario.role },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );
}

// Cria o "elenco" padrão: 1 admin, 2 médicos, 2 pacientes e 1 especialidade.
// Devolve os registros e o token de cada um.
async function criarCenario() {
  const senhaHash = await bcrypt.hash('senha123', 10);

  const especialidade = await prisma.especialidade.create({
    data: { nome: 'Cardiologia' },
  });

  const admin = await prisma.usuario.create({
    data: { nome: 'Admin Teste', email: 'admin@teste.com', senhaHash, role: 'ADMIN' },
  });

  const usuarioMedico1 = await prisma.usuario.create({
    data: { nome: 'Médica Maria', email: 'maria@teste.com', senhaHash, role: 'MEDICO' },
  });
  const medico1 = await prisma.medico.create({
    data: { crm: '123456-SP', usuarioId: usuarioMedico1.id, especialidadeId: especialidade.id },
  });

  const usuarioMedico2 = await prisma.usuario.create({
    data: { nome: 'Dr. Pedro', email: 'pedro@teste.com', senhaHash, role: 'MEDICO' },
  });
  const medico2 = await prisma.medico.create({
    data: { crm: '654321-SP', usuarioId: usuarioMedico2.id, especialidadeId: especialidade.id },
  });

  const usuarioPaciente1 = await prisma.usuario.create({
    data: { nome: 'Carlos', email: 'carlos@teste.com', senhaHash, role: 'PACIENTE' },
  });
  const paciente1 = await prisma.paciente.create({
    data: { cpf: '123.456.789-00', telefone: '(11) 91234-5678', usuarioId: usuarioPaciente1.id },
  });

  const usuarioPaciente2 = await prisma.usuario.create({
    data: { nome: 'Ana', email: 'ana@teste.com', senhaHash, role: 'PACIENTE' },
  });
  const paciente2 = await prisma.paciente.create({
    data: { cpf: '987.654.321-00', telefone: '(11) 98765-4321', usuarioId: usuarioPaciente2.id },
  });

  return {
    especialidade,
    medico1,
    medico2,
    paciente1,
    paciente2,
    tokenAdmin: gerarToken(admin),
    tokenMedico1: gerarToken(usuarioMedico1),
    tokenMedico2: gerarToken(usuarioMedico2),
    tokenPaciente1: gerarToken(usuarioPaciente1),
    tokenPaciente2: gerarToken(usuarioPaciente2),
  };
}

module.exports = { limparBanco, fecharConexao, dataFutura, criarCenario };