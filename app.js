const express = require('express');
const authRoutes = require('./routes/authRoutes');
const especialidadeRoutes = require('./routes/especialidadeRoutes');
const medicoRoutes = require('./routes/medicoRoutes');
const pacienteRoutes = require('./routes/pacienteRoutes');
const consultaRoutes = require('./routes/consultaRoutes');
const tratarErros = require('./middlewares/tratarErros');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const cors = require('cors');


const app = express();

app.use(helmet());

// CORS: permite que sites em outros endereços chamem a API pelo navegador
app.use(cors());

// Rate limit geral: cada visitante pode fazer até 100 requisições a cada 15 minutos
const limitadorGeral = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { erro: 'Muitas requisições. Tente novamente em alguns minutos.' },
  // Nos testes automatizados o limite fica desligado, senão eles bloqueiam a si mesmos
  skip: () => process.env.NODE_ENV === 'test',
});



// Rate limit do login: só 10 tentativas a cada 15 minutos (protege contra adivinhação de senha)
const limitadorLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { erro: 'Muitas tentativas de login. Tente novamente em alguns minutos.' },
  skip: () => process.env.NODE_ENV === 'test',
});

app.use(limitadorGeral);
app.use('/api/login', limitadorLogin);

app.use(express.json());
app.use('/api', authRoutes);
app.use('/api', especialidadeRoutes);
app.use('/api', medicoRoutes);
app.use('/api', pacienteRoutes);
app.use('/api', consultaRoutes);

app.get('/', (req, res) => {
  res.json({ mensagem: 'API de agendamento de consultórios funcionando!' });
});


app.use(tratarErros);

module.exports = app;