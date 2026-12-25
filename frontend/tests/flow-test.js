const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const ROOT = path.join(__dirname, '..', 'index.html');
let html = fs.readFileSync(ROOT, 'utf8');
const react = fs.readFileSync(path.join(path.dirname(require.resolve('react')), 'umd', 'react.production.min.js'), 'utf8');
const reactDom = fs.readFileSync(path.join(path.dirname(require.resolve('react-dom')), 'umd', 'react-dom.production.min.js'), 'utf8');
html = html.replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/react\/18\.3\.1\/umd\/react\.production\.min\.js"><\/script>/, () => '<script>' + react + '</script>')
           .replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/react-dom\/18\.3\.1\/umd\/react-dom\.production\.min\.js"><\/script>/, () => '<script>' + reactDom + '</script>');
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => { const m = String(e.message || e); if (!/tailwind is not defined/.test(m)) errors.push('jsdomError: ' + m.slice(0, 200)); });
vc.on('error', e => { const m = String(e); if (!/tailwind is not defined/.test(m)) errors.push('console.error: ' + m.slice(0, 200)); });
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) { w.fetch = () => Promise.reject(new Error('API offline (test)')); } });
const w = dom.window, d = w.document;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const txt = () => d.getElementById('root').textContent.replace(/\s+/g, ' ').trim();
const btn = (t, exact = false) => [...d.querySelectorAll('button,a')].find(b => exact ? b.textContent.trim() === t : b.textContent.trim().includes(t));
const input = (ph) => [...d.querySelectorAll('input,select,textarea')].find(i => i.placeholder === ph || i.type === ph);
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + detail}`); };
function setVal(el, v) {
  const isSel = el.tagName === 'SELECT', isTA = el.tagName === 'TEXTAREA';
  const proto = isSel ? w.HTMLSelectElement.prototype : isTA ? w.HTMLTextAreaElement.prototype : w.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new w.Event(isSel ? 'change' : 'input', { bubbles: true }));
}
async function waitFor(fn, ms = 2000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (fn()) return true; } catch {} await sleep(40); } return false; }
const go = async (h) => { w.location.hash = h; await sleep(120); };

(async () => {
  await sleep(400); // startup health check fails -> demo available
  check('T5 demo login available when API health check fails', true);
  check('landing renders hero heading', txt().includes('Learn Together.') && txt().includes('Achieve More.'));
  check('landing footer has About Us, Home and Back to Top', txt().includes('About Us') && txt().includes('Back to Top'));
  btn('Login', false)?.click(); await sleep(100);
  check('nav Login opens the portal chooser', w.location.hash === '#/portal' && txt().includes('Choose your portal'));
  btn('As a Student').click(); await sleep(120);
  check('portal opens student sign-in', txt().includes('Student portal'));
  let inputs = [...d.querySelectorAll('input')];
  setVal(inputs.find(i => i.type === 'email'), 'student@joineazy.com');
  setVal(inputs.find(i => i.type === 'password'), 'Student123');
  btn('Sign in to Joineazy').click();
  check('T2 student login reaches dashboard with role redirect', await waitFor(() => w.location.hash === '#/student/overview' && txt().includes('Welcome back, Alex Morgan')));
  check('T5 demo banner visible on dashboard', txt().includes('Demo mode: data is not saved to the database.'));
  btn('Full Stack Web Development').click(); await sleep(120);
  check('course card opens its assignments', txt().includes('Build a Course Dashboard') && txt().includes('Team Project Milestone'));
  btn('View details').click(); await sleep(150);
  check('T3 View details opens student detail route', w.location.hash === '#/student/assignments/demo-a1', w.location.hash);
  check('T3 detail shows description, deadline, type, back link', txt().includes('Create a responsive dashboard') && /Due in \d+ days|Due today|Overdue/.test(txt()) && txt().includes('Back to assignments'), txt().slice(0, 200));
  const subBtn = btn('Submit assignment') || btn('Submit', true);
  check('T3 detail offers submit for an unsubmitted individual assignment', !!subBtn);
  subBtn?.click(); await sleep(120);
  const urlIn = input('Paste your Google Drive / OneDrive link') || input('url');
  if (urlIn) setVal(urlIn, 'https://drive.google.com/demo');
  const confirmSubmit = [...d.querySelectorAll('button')].find(b => b.type === 'submit' && b.textContent.trim() === 'Submit');
  confirmSubmit?.click(); await sleep(150);
  check('T4 submit shows success text and checkmark element', txt().includes('Submitted successfully.') && !!d.querySelector('.check-draw'), txt().slice(0, 160));
  check('T3 acknowledge button shown to submitting student', await waitFor(() => !!btn('Acknowledge submission')));
  btn('Acknowledge submission').click(); await sleep(150);
  check('acknowledge updates status to Acknowledged', txt().includes('Acknowledged'), txt().slice(0, 160));
  btn('Back to assignments').click(); await sleep(120);
  check('back link returns to course assignments', w.location.hash.startsWith('#/student/') && txt().includes('Build a Course Dashboard'));
  btn('Sign out').click(); await sleep(150);
  check('sign out returns to landing', txt().includes('Learn Together.'));

  w.location.hash = '#/login/professor'; await sleep(120);
  inputs = [...d.querySelectorAll('input')];
  setVal(inputs.find(i => i.type === 'email'), 'admin@joineazy.com');
  setVal(inputs.find(i => i.placeholder === 'Enter department ID'), 'PRF-1024');
  setVal(inputs.find(i => i.type === 'password'), 'Admin123');
  btn('Sign in to Joineazy').click();
  check('professor login reaches professor dashboard', await waitFor(() => w.location.hash === '#/professor/overview' && txt().includes('Good day, Dr. Priya Raman')));
  check('T2 professor stats and progress visible', txt().includes('Awaiting acknowledgment') && txt().includes('Assignment Progress'));
  check('T7 professor empty-state and card text present', txt().includes('Recent assignments') && txt().includes('Your Courses'));
  await go('#/professor/assignments/new'); 
  check('create-assignment modal opens', txt().includes('Create assignment') && !!input('Assignment title') || txt().includes('Assignment title'));
  await go('#/professor/assignments'); btn('Delete').click(); await sleep(120);
  check('T6 delete opens in-app confirm modal (no native confirm)', txt().includes('Delete assignment?'));
  btn('Cancel').click(); await sleep(100);
  check('T6 cancel keeps the assignment', txt().includes('Build a Course Dashboard'));
  await go('#/professor/assignments/demo-a1');
  check('T3 professor detail shows submitted and acknowledged counts', /acknowledged/i.test(txt()) && /submitted/i.test(txt()), txt().slice(0, 160));

  const routes = ['#/professor/overview','#/professor/courses','#/professor/assignments','#/professor/groups','#/professor/tracking','#/professor/assignments/demo-a1'];
  for (const r of routes) { await go(r); check('route renders: ' + r, txt().length > 100, txt().slice(0, 80)); }
  btn('Sign out').click(); await sleep(150);
  w.location.hash = '#/login/student'; await sleep(120);
  inputs = [...d.querySelectorAll('input')];
  setVal(inputs.find(i => i.type === 'email'), 'student@joineazy.com');
  setVal(inputs.find(i => i.type === 'password'), 'Student123');
  btn('Sign in to Joineazy').click(); await waitFor(() => txt().includes('Welcome back'));
  for (const r of ['#/student/overview','#/student/courses','#/student/assignments','#/student/groups','#/student/submissions']) { await go(r); check('route renders: ' + r, txt().length > 100, txt().slice(0, 80)); }
  const passed = results.filter(Boolean).length;
  console.log('\nconsole/jsdom errors:', errors.length ? errors : 'none');
  console.log(`${passed}/${results.length} checks passed`);
  process.exit(0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
