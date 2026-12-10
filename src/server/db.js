import pg from 'pg';

// DATABASE_URL só é usada fora da Netlify (ex.: Railway).
// O pacote da Netlify é carregado por nome dinâmico para o build não quebrar entre versões.
async function connectionString() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const mod = await import('@netlify/database');
  const get = mod['getConnectionString'];
  if (typeof get === 'function') return get();
  return process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL;
}
async function pool() {
  return (globalThis.pool ??= new pg.Pool({ connectionString: await connectionString(), max: 3 }));
}
export const q = async (sql, params) => (await (await pool()).query(sql, params)).rows;

// Tudo ou nada: se um passo falhar, nada é gravado.
export async function tx(work) {
  const c = await (await pool()).connect();
  try {
    await c.query('begin');
    const result = await work(async (sql, p) => (await c.query(sql, p)).rows);
    await c.query('commit');
    return result;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}
