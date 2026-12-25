# Joineazy — Full Stack Round 2

Joineazy is a college assignment and group-management portal for students and professors. The public home page and campus photograph are preserved from the approved design. The authenticated workspace adds course management, assignment workflows, group collaboration, submission tracking and progress analytics.

## Requirements covered

- **Authentication:** student and professor registration/login, input validation, password hashing with bcrypt, JWT bearer sessions, role-protected API routes and role-specific workspaces.
- **Student workspace:** enrolled course cards, course-to-assignment navigation, assignment details, deadlines, individual/group submission, acknowledgment and submission history.
- **Professor workspace:** courses taught, student enrollment, assignment create/edit/delete, draft/published status, submission counts, acknowledgment progress and status filtering.
- **Groups:** course-linked groups, leader/member relationships, adding/removing members and leader-only group acknowledgment.
- **Progress:** status badges, progress bars, submission/acknowledgment counts and responsive layouts.
- **Database:** PostgreSQL relational schema for users, courses, course enrollments, groups, group members, assignments, assignment targets and submissions.

## Technology stack

- Frontend: React 18 (browser build) and Tailwind CSS 3 (CDN for this starter prototype)
- Backend: Node.js 20+, Express.js
- Database: PostgreSQL 16
- Authentication: JWT + bcrypt
- Local database: Docker Compose

The frontend is a single-page React application in `frontend/index.html` to keep the starter easy to preview. For a production release, the CDN dependencies should be pinned/self-hosted and the frontend can be moved into a Vite build without changing the API contracts.

## Project structure

```text
joineazy-final-project/
├── frontend/
│   ├── index.html
│   └── assets/university-campus.jpg
├── backend/
│   ├── src/
│   │   ├── db/          # PostgreSQL pool and demo seed
│   │   ├── middleware/  # JWT authentication and role guards
│   │   ├── routes/      # auth, courses, groups, assignments, submissions, analytics
│   │   └── server.js
│   ├── schema.sql
│   ├── .env.example
│   └── package.json
├── docker-compose.yml
└── README.md
```

## Run locally (Windows PowerShell)

### 1. Start PostgreSQL

Install Docker Desktop and start it. From the project root:

```powershell
docker compose up -d
```

The schema is automatically initialized when the PostgreSQL volume is created for the first time. If you already have an older development database, back it up first and apply the updated schema to that database; do not delete a volume containing data you need. From the project root, you can apply the migration with `docker compose exec -T postgres psql -U joineazy -d joineazy < backend/schema.sql`.

### 2. Configure and start the API

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run db:seed
npm run dev
```

Edit `backend/.env` before sharing or deploying. Replace `JWT_SECRET` with a long random secret (at least 32 characters). The API health endpoint is:

`http://localhost:4000/api/health`

### 3. Open the frontend

Open the `frontend` folder in VS Code and use Live Server on `frontend/index.html` (for example `http://127.0.0.1:5500`). Keep the API and PostgreSQL running in their terminals/containers.

By default, the frontend calls `http://localhost:4000/api`. For a hosted API, set `window.JOINEAZY_API_URL` before the main application script in `frontend/index.html`, for example:

```html
<script>window.JOINEAZY_API_URL = 'https://YOUR-API-HOST/api';</script>
```

Also set `CORS_ORIGIN` in the backend environment to the exact deployed frontend origin (for example your Netlify or Vercel URL).

## Demo accounts

The seed command creates these accounts:

| Role | Email | Password | College / Department ID |
|---|---|---|---|
| Student | `student@joineazy.com` | `Student123` | `2024-0142` |
| Professor | `admin@joineazy.com` | `Admin123` | `PRF-1024` |

The demo seed also creates a sample course, enrollment, group and assignment. Use these credentials for local walkthroughs. Do not use demo passwords in production.

## API overview

All endpoints except health and registration/login require `Authorization: Bearer <JWT>`.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | API/database health |
| POST | `/api/auth/register` | Public | Register student or professor |
| POST | `/api/auth/login` | Public | Authenticate and issue JWT |
| GET | `/api/auth/me` | Signed in | Current user profile |
| GET/POST | `/api/courses` | Signed in / Professor | List accessible courses / create course |
| PATCH | `/api/courses/:id` | Professor owner | Edit course |
| POST | `/api/courses/:id/enroll` | Professor owner | Enroll a student by email or college ID |
| GET | `/api/courses/:id/students` | Professor owner | List enrolled students |
| GET/POST | `/api/groups` | Signed in / Student | List visible groups / create a group |
| POST | `/api/groups/:id/members` | Group leader | Add a course-enrolled student |
| DELETE | `/api/groups/:id/members/:userId` | Group leader | Remove a non-leader member |
| GET/POST | `/api/assignments` | Signed in / Professor | List relevant assignments / create assignment |
| PATCH/DELETE | `/api/assignments/:id` | Professor owner | Edit or delete assignment |
| GET | `/api/submissions` | Signed in | View relevant submissions |
| POST | `/api/submissions/:assignmentId/submit` | Student | Submit individual or group work |
| POST | `/api/submissions/:submissionId/acknowledge` | Student / authorized leader | Acknowledge a submission |
| GET | `/api/analytics` | Professor | Course, student, assignment and submission metrics |

## Important workflow rules

1. A professor can create courses and enroll students using their registered college email or college ID.
2. Students can see courses only after enrollment.
3. A course assignment can be individual or group-based and can target all enrolled students, selected groups or selected students.
4. A student must be enrolled in the course to submit an individual assignment. For group work, the student must belong to a group linked to the assignment's course (and the selected group if group-targeted).
5. A group member can submit the group's work. **Only the group's leader can acknowledge the group submission.** The acknowledgment is stored on the shared group submission record, so every group member sees the same status.
6. Individual submissions can only be acknowledged by the student who submitted them.
7. The backend enforces ownership, role, enrollment and leader permissions; hiding a button in the UI is not the security boundary.

## Database relationships

- `users` stores student and professor identities.
- `courses.professor_id` links each course to its professor.
- `course_enrollments` links students to courses (many-to-many).
- `groups.course_id` links groups to courses; `group_members` stores members and the leader flag.
- `assignments.course_id` links each assignment to a course; `assignment_groups` and `assignment_students` store targeted audiences.
- `submissions` stores either a student submission (`student_id`) or a shared group submission (`group_id`), plus submitter, URL, timestamp and acknowledgment fields.

## QA test plan

See [`docs/ROUND2-TEST-PLAN.md`](docs/ROUND2-TEST-PLAN.md) for role-based authentication, course, group, assignment, submission, leader-acknowledgment and responsive UI test cases.

## UI/UX decisions

The approved home page uses the campus photograph and navy/blue identity. Authenticated pages use a quiet navy sidebar, light neutral canvas, white cards, clear status badges, progress bars, responsive grids and visible hover/focus states. Student and professor navigation are separated to keep each role's tasks easy to find.

## Git commit suggestions

Use meaningful commits as you complete and verify each area, for example:

```text
Preserve approved Joineazy campus landing page
Add role-based student and professor authentication
Create PostgreSQL course and enrollment relationships
Implement course and group management APIs
Add individual and group assignment workflows
Enforce group leader acknowledgment permissions
Connect submission tracking and analytics dashboards
Document local setup and deployment configuration
```

## Deployment checklist

- Deploy the frontend folder to Netlify/Vercel.
- Host the Express API and PostgreSQL database on a backend/database provider.
- Set `DATABASE_URL`, a strong `JWT_SECRET`, `PORT` and `CORS_ORIGIN` in the API environment.
- Set `window.JOINEAZY_API_URL` in the frontend to the hosted API base URL ending in `/api`.
- Seed demo data only in a demo environment; do not publish demo credentials as real user accounts.
- Test registration, login, role redirection, course enrollment, assignment CRUD, individual submission, group submission, leader-only acknowledgment and analytics on the deployed environment.

## Known scope notes

- The forgot-password interface is a UI placeholder; a production password reset requires a verified email provider and one-time reset-token flow.
- Assignment files are currently submitted as an external URL (Drive/OneDrive link); binary file upload storage is not included in this brief implementation.
- Deployment credentials are not part of this project package, so the app is prepared for deployment but has not been published to a live Netlify/Vercel or API host from this workspace.
- The optional walkthrough video and screenshots should be recorded from the final running application before submission.


## Round 2 UI additions (frontend)

The existing landing page, portal chooser, authentication card, dashboard shell, component styles, and campus hero are retained. The frontend now includes:

- Field-level authentication validation with inline errors and accessible `aria-invalid` / `aria-describedby` attributes.
- A submit-button spinner and dashboard loading skeletons.
- Assignment detail routes at `#/student/assignments/:id` and `#/professor/assignments/:id`, including deadline, audience, submission type, status, progress, group membership/leader details, and professor submission tracking.
- An in-app assignment delete confirmation dialog.
- Group submission eligibility handling and a default eligible-group selection.
- Empty states for professor course and recent-assignment cards.
- Submission/acknowledgment success feedback with a reduced-motion-aware checkmark animation.
- A demo-mode banner. The offline demo credentials are accepted only when the startup `GET /api/health` check fails. If the API is reachable, login errors are shown as returned by the API; demo credentials are not silently accepted after an API error.

### Demo mode

Demo mode is an in-memory frontend experience. Changes made in demo mode are not persisted to PostgreSQL. The dashboard displays: **“Demo mode: data is not saved to the database.”** To use persistent accounts and data, start PostgreSQL and the backend API, ensure `/api/health` responds successfully, and sign in with an account stored in the database.

### Assignment detail routes

- Student: `#/student/assignments/:id`
- Professor: `#/professor/assignments/:id`

Open an assignment from its assignment card using **View details**. The detail view reuses the existing submit and acknowledge actions. Group acknowledgment is exposed only to a group leader.

### Screenshots

Full-page screenshots are in `docs/before/` (before the responsive fix) and `docs/after/` (current state).

The following folders are reserved for visual regression evidence. Add full-page captures at 375px, 768px, and 1280px for landing, portal chooser, both auth pages, both dashboards, assignment list, and create-assignment modal.

- `docs/before/` — baseline screenshots
- `docs/after/` — updated screenshots

Screenshot comparison and a browser-based responsive audit were not completed in this environment; do not treat these placeholders as visual-regression evidence.

### Local preview

The current frontend is a single HTML file using React 18 UMD and Tailwind Play CDN. Open `frontend/index.html` with VS Code Live Server while connected to the internet so the existing CDN dependencies can load. For persistent API-backed workflows, start the backend and PostgreSQL using the existing setup instructions above.

## Frontend checks

The frontend tests run in Node with jsdom and the local React 18.3.1 builds, without a browser. They are in `frontend/tests/`:

```bash
cd frontend/tests && npm install && npm test
```

- `flow-test.js` runs the demo-mode flow: landing, portal, student and professor sign-in, course-to-assignment navigation, assignment detail, submit, acknowledge, delete confirmation, and every dashboard route. It fails on any console error.
- `auth-fallback-test.js` confirms that, when `/api/health` succeeds, demo credentials are not used and the real API error is shown.

Visual and responsive checks (run with a headless Chromium through puppeteer-core):

- `docs/before/` and `docs/after/` hold full-page screenshots of the eight required screens at 375px, 768px and 1280px, plus `audit.json`. The audit checks each screen for horizontal overflow. No screen overflowed at any width.
- The one responsive fix was a darker hero overlay below 760px, so the headline and copy stay readable over the campus photo.
- The campus photo is now loaded from `frontend/assets/university-campus.jpg` instead of three embedded base64 copies. The 24 screenshots are pixel-identical before and after this change.
- Desktop and tablet were checked by the overflow audit and the screenshots. The visual review covered the mobile landing page and the create-assignment modal.

## Backend, database and JWT

**Setup**

1. `cd backend && cp .env.example .env`, then set `JWT_SECRET` to a random value of at least 32 characters. The server refuses to start with a missing, short or placeholder secret.
2. `docker compose up -d` from the project root. The schema loads only into a fresh database volume. To reset a development database, run `docker compose down -v` first.
3. `cd backend && npm install && npm run db:seed && npm start`. The API runs at `http://localhost:4000/api`.

**Database rules (enforced in `schema.sql`, not only in the API)**

- A student can belong to only one group per course (trigger).
- Each group has at most one leader, and the leader must be a member.
- Each submission has exactly one owner: a student (individual work) or a group (group work).
- The views `assignment_recipients` and `assignment_student_status` give each student's status on each assignment: pending, submitted or acknowledged. A group's acknowledgment is shared by every member.

**JWT**

- Tokens use HS256 only. The payload holds the user id, role and email, and expires after `JWT_EXPIRES_IN` (default 1 day).
- `POST /api/auth/login` returns `redirectTo` (`/student/overview` or `/professor/overview`) based on the role.
- Requests without a valid token get 401. Requests with a role that is not allowed get 403.
- Password checks take the same time whether or not the user exists.

**Tests** (start the API first)

- `cd backend && npm test` runs the API suite (20 checks) and the JWT suite (13 checks).
- `cd frontend/tests && npm install && npm run live` checks that the frontend signs in through the real API and loads courses from PostgreSQL.

## Supabase (hosted PostgreSQL)

The database can run on Supabase (free plan). The backend uses the same `DATABASE_URL` for local Docker and Supabase.

1. In the Supabase dashboard, open the project and go to **Project Settings → Database → Reset database password**. Save the new password somewhere safe.
2. Open **Connect** (or **Project Settings → Database**) and copy the **Session pooler** URI. Replace the password placeholder with your password, URL-encoded (for example `@` becomes `%40`).
3. In `backend/.env`, set:
   ```
   DATABASE_URL=postgresql://postgres.<project-ref>:<password>@<pooler-host>:5432/postgres
   DATABASE_SSL=true
   ```
4. Run `cd backend && npm run db:check`. It should report `SSL in use: yes`. Then `npm run db:schema` and `npm run db:seed`, which skip work that is already done.

The schema is already applied to the `joineazy` project on Supabase (region `ap-south-1`), with the demo accounts and the security fixes. Row Level Security is enabled on every public table, so the public Supabase API cannot read them. The backend connects as the table owner and is not affected. The Supabase security advisor reports no errors or warnings. It reports one informational item, "RLS enabled, no policy", which is intentional.

On the free plan, a project pauses after about a week without activity. Resume it from the dashboard.
