// Applies backend/schema.sql to the database in DATABASE_URL (local Docker or Supabase).
// Safe to run twice: if the schema already exists, nothing is changed.
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import dotenv from 'dotenv';
import {pool} from './pool.js';
dotenv.config();
const here = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(path.join(here, '..', '..', 'schema.sql'), 'utf8');
const run = async () => {
  const exists = await pool.query("SELECT to_regclass('public.users') AS t");
  if (exists.rows[0].t) { console.log('Schema already exists in this database. Nothing changed.'); return; }
  await pool.query(sql);
  console.log('Schema applied successfully.');
};
run().catch(e => { console.error('Schema apply failed:', e.message); process.exitCode = 1; }).finally(() => pool.end());
