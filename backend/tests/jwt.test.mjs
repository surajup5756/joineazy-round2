// JWT checks: sign-in responses, token contents, rejected tokens and role enforcement.
// Needs the API running with the same JWT_SECRET as backend/.env.
import 'dotenv/config';
import jwt from 'jsonwebtoken';
const BASE = process.env.API_BASE || 'http://localhost:4000/api';
const SECRET = process.env.JWT_SECRET;
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + detail}`); };
async function call(method, path, token, body) {
  const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
(async () => {
  const s = await call('POST', '/auth/login', null, { email: 'student@joineazy.com', password: 'Student123', role: 'student' });
  const p = await call('POST', '/auth/login', null, { email: 'admin@joineazy.com', password: 'Admin123', role: 'professor', studentOrEmployeeId: 'PRF-1024' });
  check('student sign-in returns a JWT and the student redirect', s.status === 200 && !!s.data.token && s.data.redirectTo === '/student/overview', JSON.stringify(s.data).slice(0, 120));
  check('professor sign-in returns a JWT and the professor redirect', p.status === 200 && !!p.data.token && p.data.redirectTo === '/professor/overview');
  const dec = jwt.decode(s.data.token);
  check('token carries id, role and expiry, and no password data', dec.role === 'student' && !!dec.id && !!dec.exp && !('password' in dec));
  check('wrong password is rejected with 401', (await call('POST', '/auth/login', null, { email: 'student@joineazy.com', password: 'wrong-password', role: 'student' })).status === 401);
  check('student cannot sign in through the professor portal (401)', (await call('POST', '/auth/login', null, { email: 'student@joineazy.com', password: 'Student123', role: 'professor', studentOrEmployeeId: '2024-0142' })).status === 401);
  check('request without a token is rejected (401)', (await call('GET', '/courses', null)).status === 401);
  check('tampered signature is rejected (401)', (await call('GET', '/courses', s.data.token.slice(0, -4) + 'abcd')).status === 401);
  check('token signed with another algorithm (HS512) is rejected (401)', (await call('GET', '/courses', jwt.sign({ id: dec.id, role: 'professor' }, SECRET, { algorithm: 'HS512' }))).status === 401);
  const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') + '.' + Buffer.from(JSON.stringify({ id: dec.id, role: 'professor' })).toString('base64url') + '.';
  check('alg=none token is rejected (401)', (await call('GET', '/courses', none)).status === 401);
  check('expired token is rejected (401)', (await call('GET', '/courses', jwt.sign({ id: dec.id, role: 'student', exp: Math.floor(Date.now() / 1000) - 60 }, SECRET, { algorithm: 'HS256' }))).status === 401);
  check('student token cannot use a professor-only route (403)', (await call('POST', '/courses', s.data.token, { courseCode: 'JWT-X', title: 'x', department: 'CS' })).status === 403);
  check('professor token cannot submit as a student (403)', (await call('POST', '/submissions/00000000-0000-0000-0000-000000000000/submit', p.data.token, {})).status === 403);
  check('valid token works on /auth/me and returns the same user', (await call('GET', '/auth/me', s.data.token)).data.user?.id === dec.id);
  const failed = results.filter(x => !x).length;
  console.log(`\n${results.length - failed}/${results.length} JWT checks passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
