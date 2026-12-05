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

module.exports = { limparBanco, fecharConexao };