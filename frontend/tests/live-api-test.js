// Live check: the frontend signs in through the real API (not demo data) and loads courses from PostgreSQL.
// Start the backend first (cd backend && npm run db:seed && npm start).
const path = require('path'), fs = require('fs');
const { JSDOM, VirtualConsole } = require('jsdom');
let html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const rs = p => fs.readFileSync(p, 'utf8');
const reactDir = path.dirname(require.resolve('react')), rdomDir = path.dirname(require.resolve('react-dom'));
html = html.replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/react\/18\.3\.1\/umd\/react\.production\.min\.js"><\/script>/, () => '<script>' + rs(path.join(reactDir, 'umd', 'react.production.min.js')) + '</script>')
  .replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/react-dom\/18\.3\.1\/umd\/react-dom\.production\.min\.js"><\/script>/, () => '<script>' + rs(path.join(rdomDir, 'umd', 'react-dom.production.min.js')) + '</script>');
const vc = new VirtualConsole(); const errors = [];
vc.on('jsdomError', e => { const m = String(e.message || e); if (!/tailwind is not defined/.test(m)) errors.push(m.slice(0, 160)); });
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.fetch = (u, o) => fetch(u, o); } });
const w = dom.window, d = w.document, sleep = ms => new Promise(r => setTimeout(r, ms));
const txt = () => d.getElementById('root').textContent.replace(/\s+/g, ' ');
const set = (el, v) => { Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new w.Event('input', { bubbles: true })); };
(async () => {
  await sleep(800);
  w.location.hash = '#/login/student'; await sleep(150);
  const ins = [...d.querySelectorAll('input')];
  set(ins.find(i => i.type === 'email'), 'student@joineazy.com'); set(ins.find(i => i.type === 'password'), 'Student123');
  [...d.querySelectorAll('button')].find(b => b.textContent.includes('Sign in to Joineazy')).click();
  for (let i = 0; i < 60 && !txt().includes('Welcome back, Alex Morgan'); i++) await sleep(100);
  const welcomed = txt().includes('Welcome back, Alex Morgan');
  const courseBtn = [...d.querySelectorAll('button')].find(b => b.textContent.includes('Full Stack Web Development'));
  courseBtn?.click(); await sleep(200);
  const uuid = /#\/student\/courses\/[0-9a-f]{8}-[0-9a-f]{4}-/.test(w.location.hash);
  const ok = welcomed && !txt().includes('Demo mode') && uuid;
  console.log(ok ? 'PASS  live sign-in through the API loads courses from PostgreSQL (no demo data)' : 'FAIL  live API check', ok ? '' : txt().slice(0, 160));
  console.log('errors:', errors.length ? errors : 'none');
  process.exit(ok ? 0 : 1);
})();
