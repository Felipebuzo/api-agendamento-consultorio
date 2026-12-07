# API de Agendamento de Consultórios

API REST para agendamento de consultas em consultórios, com autenticação JWT e controle de acesso por perfil (administrador, médico e paciente).

## Tecnologias

- Node.js e Express 5
- Prisma 5 (ORM) e MySQL
- JWT (jsonwebtoken) e bcrypt para autenticação e senhas
- Zod 4 para validação dos dados de entrada
- Jest e Supertest para testes automatizados
- Nodemon para desenvolvimento

## Funcionalidades

- Login único com três perfis: **ADMIN**, **MEDICO** e **PACIENTE**
- Cadastro de especialidades e médicos (somente admin)
- Cadastro de pacientes aberto (o próprio paciente se cadastra)
- Marcação, listagem, cancelamento e remarcação de consultas
- Consulta de horários livres de um médico em um dia
- Validação de corpo, query e parâmetros da requisição
- Tratamento centralizado de erros, sem vazar detalhes internos
- Script de seed para criar o primeiro administrador com segurança
- Testes automatizados de login, permissões e consultas, rodando em um banco separado

## Como rodar na sua máquina

### Pré-requisitos

- Node.js instalado
- MySQL rodando localmente

### Passo a passo

1. Clone o repositório e entre na pasta:

```bash
git clone https://github.com/Felipebuzo/api-agendamento-consultorio.git
cd api-agendamento-consultorio
```

2. Instale as dependências:

```bash
npm install
```

3. Crie um arquivo `.env` na raiz com as variáveis abaixo (troque pelos seus valores):

```env
DATABASE_URL="mysql://usuario:senha@localhost:3306/agendamento_consultorio"
JWT_SECRET="uma-chave-secreta-longa-e-dificil-de-adivinhar"
PORT=3333
ADMIN_NOME="Administrador"
ADMIN_EMAIL="admin@exemplo.com"
ADMIN_SENHA="troque-por-uma-senha-forte"
```

4. Crie as tabelas no banco:

```bash
npx prisma migrate dev
```

5. Crie o primeiro administrador (usa o `ADMIN_EMAIL` e a `ADMIN_SENHA` do `.env`):

```bash
npm run seed
```

6. Ligue a API:

```bash
npm run dev
```

A API fica disponível em `http://localhost:3333`. Para testar, faça login em `POST /api/login` com o email e a senha do administrador criado no passo 5.

### Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Liga a API e reinicia sozinha ao salvar arquivos (nodemon) |
| `npm start` | Liga a API do jeito simples |
| `npm run seed` | Cria o primeiro admin no banco (pode rodar mais de uma vez, não duplica) |
| `npm test` | Roda os testes automatizados (Jest + Supertest) no banco de teste |

## Testes

Os testes automatizados usam **Jest** e **Supertest**: o Supertest faz as requisições direto no app, sem precisar ligar o servidor. Eles rodam em um **banco separado** (`agendamento_consultorio_teste`), para nunca tocar nos dados de desenvolvimento.

### Como rodar os testes

1. Crie o banco de teste no MySQL:

```sql
CREATE DATABASE agendamento_consultorio_teste;
```

2. Crie um arquivo `.env.test` na raiz com o endereço do banco de teste e uma chave própria (troque usuário e senha pelos seus):

```env
DATABASE_URL="mysql://usuario:senha@localhost:3306/agendamento_consultorio_teste"
JWT_SECRET="segredo-so-para-testes"
```

3. Crie as tabelas no banco de teste:

```bash
npx dotenv -e .env.test -- npx prisma migrate deploy
```

4. Rode os testes:

```bash
npm test
```

O `.env.test` não vai para o repositório (está no `.gitignore`), assim como o `.env`.

### O que é testado

- **Login:** sucesso (200 com token), senha errada (401) e dados inválidos (400).
- **Permissões:** quem pode e quem não pode acessar cada rota (401 sem token, 403 sem permissão, sucesso para o perfil certo).
- **Criar consulta:** sucesso, `pacienteId` do corpo ignorado para paciente, conflito de horário (409), médicos diferentes no mesmo horário e horário fora do expediente (400).
- **Agenda:** paciente vê só as próprias consultas, médico vê só a própria agenda e admin vê todas.
- **Cancelar e remarcar:** só o dono ou o admin podem (403 para os demais), consulta inexistente (404), horário liberado após cancelar e conflito ao remarcar (409).

### Como os testes funcionam

- **Trava de segurança:** antes de qualquer teste, o projeto confere se o `DATABASE_URL` contém "teste" no nome. Se não contiver, os testes são interrompidos para não apagar dados reais.
- **Banco limpo:** as tabelas são esvaziadas antes de cada teste, então um teste nunca depende de outro.
- **Datas relativas:** as datas das consultas são calculadas a partir de "hoje", para os testes não quebrarem com o passar do tempo.
- **Um arquivo por vez:** o `npm test` usa `--runInBand`, porque todos os arquivos compartilham o mesmo banco de teste.

## Rotas

Todas as rotas ficam sob o prefixo `/api`. As rotas protegidas exigem o header `Authorization: Bearer SEU_TOKEN`.

| Método | Rota | Quem pode |
|---|---|---|
| POST | `/api/login` | Público |
| POST | `/api/cadastro` | Admin |
| POST | `/api/especialidades` | Admin |
| GET | `/api/especialidades` e `/api/especialidades/:id` | Qualquer usuário logado |
| DELETE | `/api/especialidades/:id` | Admin |
| POST | `/api/medicos` | Admin |
| GET | `/api/medicos` | Qualquer usuário logado |
| POST | `/api/pacientes` | Público |
| GET | `/api/pacientes` | Admin |
| POST | `/api/consultas` | Admin e paciente |
| GET | `/api/consultas` | Qualquer usuário logado (cada um vê o que lhe pertence) |
| GET | `/api/horarios-livres?medicoId=1&data=2026-12-15` | Qualquer usuário logado |
| PATCH | `/api/consultas/:id/cancelar` | Dono da consulta ou admin |
| PATCH | `/api/consultas/:id/remarcar` | Dono da consulta ou admin |

## Regras de negócio

- Toda consulta dura **30 minutos**, em blocos de 30 minutos, entre **8h e 18h**.
- A data da consulta precisa estar no futuro.
- Um médico não pode ter duas consultas agendadas na mesma janela de horário.
- Cancelar **não apaga** a consulta: ela passa para o status `CANCELADA` e o horário volta a ficar livre.
- Remarcar refaz a checagem de conflito, ignorando a própria consulta.
- O paciente vê só as próprias consultas, o médico vê só a própria agenda e o admin vê todas.
- Os horários são interpretados como horário de Brasília e guardados em UTC no banco.

## Segurança

- Senhas guardadas com hash (bcrypt) e token JWT com validade de 8 horas.
- O login responde com uma mensagem genérica para não revelar se o email existe.
- Ordem das verificações em cada rota: autenticação, permissão, validação e só então a regra de negócio.
- Erros inesperados devolvem apenas "Erro interno do servidor"; o detalhe fica no terminal.
- O primeiro administrador é criado por script (seed), com email e senha vindos do `.env`, que não vai para o repositório.

## Autor

Felipe Goncalves Buzo - [GitHub](https://github.com/Felipebuzo)