import pg from 'pg';
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
export const q = async (sql, params = []) => (await pool.query(sql, params)).rows;
export const one = async (sql, params) => (await q(sql, params))[0];
