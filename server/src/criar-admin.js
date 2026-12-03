import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool, one } from './db.js';

const { ADMIN_NOME = 'Administrador', ADMIN_EMAIL, ADMIN_SENHA } = process.env;
if (!ADMIN_EMAIL || !ADMIN_SENHA) {
  console.error('Defina ADMIN_EMAIL e ADMIN_SENHA no arquivo .env');
  process.exit(1);
}
await one(
  `INSERT INTO usuarios (nome, email, senha, tipo) VALUES ($1, $2, $3, 'administrador')
   ON CONFLICT (email) DO UPDATE SET tipo = 'administrador'`,
  [ADMIN_NOME, ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_SENHA, 10)]
);
console.log('Administrador pronto:', ADMIN_EMAIL);
await pool.end();

