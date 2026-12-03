import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { q, one } from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

const h = (f) => (req, res, next) => f(req, res, next).catch(next);
const staff = ['tecnico', 'administrador'];
const gerarToken = (u) => jwt.sign({ id: u.id_usuario }, process.env.JWT_SECRET, { expiresIn: '8h' });

// Middleware de autenticação: confere o token e busca o usuário ATUAL no banco,
// assim uma mudança de tipo feita pelo administrador vale imediatamente.
const auth = (...tipos) => h(async (req, res, next) => {
  let id;
  try { id = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET).id; }
  catch { return res.status(401).json({ erro: 'Sessão inválida. Entre novamente.' }); }
  const u = await one('SELECT id_usuario, nome, email, tipo, id_instituicao, ativo FROM usuarios WHERE id_usuario = $1', [id]);
  if (!u || !u.ativo) return res.status(401).json({ erro: 'Usuário inativo.' });
  if (tipos.length && !tipos.includes(u.tipo)) return res.status(403).json({ erro: 'Você não tem permissão para isso.' });
  req.user = u;
  next();
});

// ---------- Autenticação ----------
app.post('/api/auth/register', h(async (req, res) => {
  const { nome, email, senha, id_instituicao } = req.body;
  if (!nome || !email || !senha || !id_instituicao) return res.status(400).json({ erro: 'Preencha todos os campos.' });
  if (senha.length < 6) return res.status(400).json({ erro: 'A senha precisa ter ao menos 6 caracteres.' });
  if (await one('SELECT 1 FROM usuarios WHERE email = $1', [email.toLowerCase()]))
    return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
  // O tipo NUNCA vem do cliente: o banco aplica o padrão 'solicitante'.
  const u = await one(
    'INSERT INTO usuarios (nome, email, senha, id_instituicao) VALUES ($1,$2,$3,$4) RETURNING id_usuario, nome, email, tipo, id_instituicao',
    [nome.trim(), email.toLowerCase(), await bcrypt.hash(senha, 10), id_instituicao]);
  res.status(201).json({ token: gerarToken(u), user: u });
}));

app.post('/api/auth/login', h(async (req, res) => {
  const { email = '', senha = '' } = req.body;
  const u = await one('SELECT * FROM usuarios WHERE email = $1', [email.toLowerCase()]);
  if (!u || !u.ativo || !(await bcrypt.compare(senha, u.senha))) return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
  const { senha: _, ...user } = u;
  res.json({ token: gerarToken(u), user });
}));

app.get('/api/auth/me', auth(), (req, res) => res.json(req.user));

// ---------- Instituições ----------
app.get('/api/instituicoes', h(async (req, res) => {
  res.json(await q(`
    SELECT i.id_instituicao, i.nome, i.tipo,
      COALESCE(json_agg(json_build_object('id_setor', s.id_setor, 'nome', s.nome) ORDER BY s.nome)
               FILTER (WHERE s.id_setor IS NOT NULL), '[]') AS setores
    FROM instituicoes i LEFT JOIN setores s ON s.id_instituicao = i.id_instituicao
    WHERE i.ativo GROUP BY i.id_instituicao ORDER BY i.nome`));
}));

app.post('/api/instituicoes', auth('administrador'), h(async (req, res) => {
  const { nome, tipo, setores = [] } = req.body;
  if (!nome || !setores.length) return res.status(400).json({ erro: 'Informe o nome e ao menos um setor.' });
  const i = await one('INSERT INTO instituicoes (nome, tipo) VALUES ($1,$2) RETURNING id_instituicao', [nome.trim(), tipo || null]);
  for (const s of setores) await q('INSERT INTO setores (id_instituicao, nome) VALUES ($1,$2)', [i.id_instituicao, s]);
  res.status(201).json(i);
}));

// ---------- Chamados ----------
const BASE = `SELECT c.*, i.nome AS instituicao, s.nome AS setor, u.nome AS solicitante, t.nome AS tecnico
  FROM chamados c
  JOIN instituicoes i ON i.id_instituicao = c.id_instituicao
  LEFT JOIN setores s ON s.id_setor = c.id_setor
  JOIN usuarios u ON u.id_usuario = c.id_usuario
  LEFT JOIN usuarios t ON t.id_usuario = c.id_tecnico`;

// Solicitante só enxerga chamados da própria instituição.
async function buscar(user, id) {
  const p = []; let sql = BASE + ' WHERE 1=1';
  if (user.tipo === 'solicitante') { p.push(user.id_instituicao); sql += ` AND c.id_instituicao = $${p.length}`; }
  if (id) { p.push(id); sql += ` AND c.id_chamado = $${p.length}`; }
  return q(sql + ' ORDER BY c.id_chamado DESC', p);
}

app.get('/api/chamados', auth(), h(async (req, res) => res.json(await buscar(req.user))));

app.get('/api/chamados/:id', auth(), h(async (req, res) => {
  const [chamado] = await buscar(req.user, req.params.id);
  if (!chamado) return res.status(404).json({ erro: 'Chamado não encontrado.' });
  const atendimentos = await q(
    `SELECT a.*, u.nome AS usuario FROM atendimentos a JOIN usuarios u ON u.id_usuario = a.id_usuario
     WHERE a.id_chamado = $1 ORDER BY a.data_atendimento`, [req.params.id]);
  res.json({ chamado, atendimentos });
}));

app.post('/api/chamados', auth(), h(async (req, res) => {
  const { id_setor, equipamento, prioridade = 'media', titulo, descricao } = req.body;
  const inst = req.user.tipo === 'solicitante' ? req.user.id_instituicao : req.body.id_instituicao;
  if (!titulo || !descricao || !inst) return res.status(400).json({ erro: 'Informe instituição, título e descrição.' });
  if (!['baixa', 'media', 'alta'].includes(prioridade)) return res.status(400).json({ erro: 'Prioridade inválida.' });
  const c = await one(
    `INSERT INTO chamados (id_usuario, id_instituicao, id_setor, equipamento, titulo, descricao, prioridade)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id_chamado`,
    [req.user.id_usuario, inst, id_setor || null, equipamento || null, titulo.trim(), descricao.trim(), prioridade]);
  res.status(201).json(c);
}));

app.post('/api/chamados/:id/assumir', auth(...staff), h(async (req, res) => {
  const c = await one(
    "UPDATE chamados SET status='em_atendimento', id_tecnico=$1 WHERE id_chamado=$2 AND status='aberto' RETURNING id_chamado",
    [req.user.id_usuario, req.params.id]);
  if (!c) return res.status(409).json({ erro: 'Este chamado não pode ser assumido.' });
  await q('INSERT INTO atendimentos (id_chamado, id_usuario, acao_realizada) VALUES ($1,$2,$3)',
    [c.id_chamado, req.user.id_usuario, 'Chamado assumido por ' + req.user.nome]);
  res.json({ ok: true });
}));

// chamado em atendimento que pertence ao técnico (ou qualquer um, se for administrador)
const meu = (req) => one(
  "SELECT id_chamado FROM chamados WHERE id_chamado=$1 AND status='em_atendimento' AND ($2='administrador' OR id_tecnico=$3)",
  [req.params.id, req.user.tipo, req.user.id_usuario]);

app.post('/api/chamados/:id/atendimentos', auth(...staff), h(async (req, res) => {
  const { acao_realizada } = req.body;
  if (!acao_realizada) return res.status(400).json({ erro: 'Descreva o procedimento.' });
  if (!(await meu(req))) return res.status(409).json({ erro: 'Chamado indisponível para registro.' });
  await q('INSERT INTO atendimentos (id_chamado, id_usuario, acao_realizada) VALUES ($1,$2,$3)',
    [req.params.id, req.user.id_usuario, 'Procedimento: ' + acao_realizada]);
  res.status(201).json({ ok: true });
}));

app.post('/api/chamados/:id/resolver', auth(...staff), h(async (req, res) => {
  const { diagnostico, solucao } = req.body;
  if (!diagnostico || !solucao) return res.status(400).json({ erro: 'Informe diagnóstico e solução.' });
  if (!(await meu(req))) return res.status(409).json({ erro: 'Chamado indisponível para encerramento.' });
  await q("UPDATE chamados SET status='resolvido', diagnostico=$1, solucao=$2, data_conclusao=NOW() WHERE id_chamado=$3",
    [diagnostico, solucao, req.params.id]);
  await q('INSERT INTO atendimentos (id_chamado, id_usuario, acao_realizada) VALUES ($1,$2,$3)',
    [req.params.id, req.user.id_usuario, 'Chamado resolvido: ' + solucao]);
  res.json({ ok: true });
}));

// ---------- Usuários (somente administrador) ----------
app.get('/api/usuarios', auth('administrador'), h(async (req, res) => {
  res.json(await q(`SELECT u.id_usuario, u.nome, u.email, u.tipo, i.nome AS instituicao
    FROM usuarios u LEFT JOIN instituicoes i ON i.id_instituicao = u.id_instituicao ORDER BY u.nome`));
}));

app.patch('/api/usuarios/:id/tipo', auth('administrador'), h(async (req, res) => {
  const { tipo } = req.body;
  if (!['solicitante', 'tecnico', 'administrador'].includes(tipo)) return res.status(400).json({ erro: 'Tipo inválido.' });
  if (+req.params.id === req.user.id_usuario) return res.status(400).json({ erro: 'Você não pode alterar o seu próprio tipo.' });
  const u = await one('UPDATE usuarios SET tipo=$1 WHERE id_usuario=$2 RETURNING id_usuario, tipo', [tipo, req.params.id]);
  if (!u) return res.status(404).json({ erro: 'Usuário não encontrado.' });
  res.json(u);
}));

app.use((e, req, res, next) => { console.error(e); res.status(500).json({ erro: 'Erro interno do servidor.' }); });
app.listen(process.env.PORT || 3001, () => console.log('API HelpTech em http://localhost:' + (process.env.PORT || 3001)));
