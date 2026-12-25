// End-to-end checks for Round 2 backend rules. Run with the API and PostgreSQL up:
//   npm run db:seed && npm test
const BASE = process.env.API_BASE || 'http://localhost:4000/api';
const run = Date.now().toString(36);
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + detail}`); };

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const login = async (email, password, role, studentOrEmployeeId) => (await call('POST', '/auth/login', null, { email, password, role, studentOrEmployeeId })).data.token;
const future = (days) => new Date(Date.now() + days * 86400000).toISOString();

(async () => {
  check('health endpoint reports database connected', (await call('GET', '/health')).status === 200);

  const profToken = await login('admin@joineazy.com', 'Admin123', 'professor', 'PRF-1024');
  const alexToken = await login('student@joineazy.com', 'Student123', 'student');
  check('demo professor and student can sign in with JWT', !!profToken && !!alexToken);

  const reg = await call('POST', '/auth/register', null, { name: 'Bina Rao', studentOrEmployeeId: '2024-' + run, email: `bina-${run}@test.edu`, department: 'Computer Science', sessionYear: '2025-26', password: 'Secret123', role: 'student' });
  check('student registration returns 201', reg.status === 201, JSON.stringify(reg.data));
  const binaEmail = `bina-${run}@test.edu`, binaId = '2024-' + run;
  const binaToken = await login(binaEmail, 'Secret123', 'student');

  const courses = (await call('GET', '/courses', profToken)).data.courses;
  const course = courses.find(c => c.course_code === 'CS301');
  check('professor sees CS301', !!course);
  check('professor enrolls a student by college ID', (await call('POST', `/courses/${course.id}/enroll`, profToken, { studentId: binaId })).status === 201);

  const groups = (await call('GET', '/groups', alexToken)).data.groups;
  const team = groups.find(g => g.name === 'Team Alpha');
  check('leader (Alex) adds enrolled member Bina', (await call('POST', `/groups/${team.id}/members`, alexToken, { emailOrId: binaId })).status === 201);
  check('student cannot join a second group in the same course', (await call('POST', '/groups', binaToken, { name: 'Second ' + run, courseId: course.id })).status === 400, 'expected 400');

  const gAssign = await call('POST', '/assignments', profToken, { courseId: course.id, title: 'Group milestone ' + run, description: 'Milestone', dueDate: future(5), submissionType: 'group', visibility: 'groups', groupIds: [team.id] });
  check('professor creates a group assignment for a group', gAssign.status === 201, JSON.stringify(gAssign.data));
  const gId = gAssign.data.assignment?.id;

  const bSub = await call('POST', `/submissions/${gId}/submit`, binaToken, { groupId: team.id, submissionUrl: 'https://drive.google.com/x' });
  check('member submits group work for the group', bSub.status === 201, JSON.stringify(bSub.data));
  const shared = bSub.data.submission?.id;
  check('non-leader cannot acknowledge group submission (403)', (await call('POST', `/submissions/${shared}/acknowledge`, binaToken, {})).status === 403);
  check('leader acknowledges group submission (200)', (await call('POST', `/submissions/${shared}/acknowledge`, alexToken, {})).status === 200);
  const binaView = (await call('GET', '/submissions', binaToken)).data.submissions.find(s => s.id === shared);
  check('acknowledgment is visible to every group member', !!binaView?.acknowledged_at);

  const trk = await call('GET', `/assignments/${gId}/tracking`, profToken);
  const rows = (trk.data.tracking || []).filter(r => [ '2024-0142', binaId ].includes(r.student_employee_id));
  check('professor tracking lists every group member with status', trk.status === 200 && rows.length === 2 && rows.every(r => r.status === 'acknowledged'), JSON.stringify(trk.data).slice(0, 160));

  const iAssign = await call('POST', '/assignments', profToken, { courseId: course.id, title: 'Individual lab ' + run, description: 'Lab', dueDate: future(5), submissionType: 'individual', visibility: 'all' });
  const iId = iAssign.data.assignment?.id;
  const aSub = await call('POST', `/submissions/${iId}/submit`, alexToken, { submissionUrl: 'https://drive.google.com/a' });
  await call('POST', `/submissions/${iId}/submit`, binaToken, { submissionUrl: 'https://drive.google.com/b' });
  check('student cannot acknowledge another student submission (403)', (await call('POST', `/submissions/${aSub.data.submission?.id}/acknowledge`, binaToken, {})).status === 403);
  await call('POST', `/submissions/${aSub.data.submission?.id}/acknowledge`, alexToken, {});
  const iTrk = (await call('GET', `/assignments/${iId}/tracking`, profToken)).data.tracking || [];
  const alexRow = iTrk.find(r => r.student_employee_id === '2024-0142'), binaRow = iTrk.find(r => r.student_employee_id === binaId);
  check('tracking shows acknowledged and submitted per student', alexRow?.status === 'acknowledged' && binaRow?.status === 'submitted', JSON.stringify(iTrk).slice(0, 160));

  const filtered = (await call('GET', '/submissions?status=acknowledged', profToken)).data.submissions || [];
  check('professor can filter submissions by status', filtered.length > 0 && filtered.every(s => !!s.acknowledged_at), `returned ${filtered.length} rows, some not acknowledged`);

  await call('PATCH', `/assignments/${gId}`, profToken, { title: 'Group milestone renamed ' + run });
  const after = (await call('GET', '/assignments', profToken)).data.assignments.find(a => a.id === gId);
  check('editing only the title keeps the group targeting', (after?.group_ids || []).length === 1, `group_ids=${JSON.stringify(after?.group_ids)}`);

  check('submission URL must be http or https (400)', (await call('POST', `/submissions/${iId}/submit`, binaToken, { submissionUrl: 'javascript:alert(1)' })).status === 400);
  check('professor cannot submit work (403)', (await call('POST', `/submissions/${iId}/submit`, profToken, {})).status === 403);

  const stuList=await call('GET','/assignments',alexToken);
  check('student assignment list loads and includes the seeded assignment (no SQL error)', stuList.status===200 && (stuList.data.assignments||[]).some(a=>a.title==='Build a Course Dashboard'), 'status '+stuList.status);
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
