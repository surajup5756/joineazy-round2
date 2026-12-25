// Checks the configured DATABASE_URL: server version, SSL in use, and the number of public tables.
import dotenv from 'dotenv';
import {pool} from './pool.js';
dotenv.config();
const run = async () => {
  const info = await pool.query("SELECT current_database() db, version() v, (SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()) ssl");
  const client = await pool.connect();
console.log(
  'Client TLS:',
  client.connection.stream.encrypted ? 'yes' : 'no'
);
client.release();
  const tables = await pool.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema = 'public'");
  console.log(`Connected to database: ${info.rows[0].db}`);
  console.log(`SSL in use: ${info.rows[0].ssl ? 'yes' : 'no'}`);
  console.log(`Tables in public schema: ${tables.rows[0].n}`);
  console.log(info.rows[0].v.split(',')[0]);
};
run().catch(e => { console.error('Connection failed:', e.message); process.exitCode = 1; }).finally(() => pool.end());
