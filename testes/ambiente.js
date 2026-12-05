const path = require('path');


require('dotenv').config({ path: path.resolve(__dirname, '..', '.env.test') });

const urlDoBanco = process.env.DATABASE_URL || '';

// TRAVA DE SEGURANÇA
if (!urlDoBanco.includes('teste')) {
  throw new Error(
    'TRAVA DE SEGURANÇA: o DATABASE_URL não parece ser o banco de teste. ' +
      'Os testes foram interrompidos para não apagar dados reais.'
  );
}