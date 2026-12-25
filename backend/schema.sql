-- Joineazy Round 2 schema (PostgreSQL 16). Fresh install: docker compose down -v && docker compose up -d
-- Core rules enforced in the database, not only in the API:
--   * one role per user (student | professor), unique college/department ID and email
--   * a course belongs to one professor; students join courses via course_enrollments
--   * a group belongs to one course; a student can be in only one group per course
--   * every group has at most one leader, and the leader must be a member
--   * a submission belongs to exactly one owner: a student (individual) or a group (group work)
--   * one submission per student or per group per assignment; acknowledgment is stored on that row,
--     so a leader's acknowledgment is shared with every member of the group

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                VARCHAR(100) NOT NULL,
  student_employee_id VARCHAR(40)  NOT NULL UNIQUE,   -- college ID for students, department ID for professors
  email               VARCHAR(180) NOT NULL UNIQUE,
  department          VARCHAR(120) NOT NULL,
  session_year        VARCHAR(20),                    -- students only
  password_hash       TEXT         NOT NULL,
  role                VARCHAR(12)  NOT NULL CHECK (role IN ('student','professor')),
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE courses (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_code  VARCHAR(30)  NOT NULL UNIQUE,
  title        VARCHAR(160) NOT NULL,
  description  TEXT         NOT NULL DEFAULT '',
  department   VARCHAR(120) NOT NULL,
  professor_id UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  semester     VARCHAR(40)  NOT NULL DEFAULT '2026-27',
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_courses_professor ON courses(professor_id);

CREATE TABLE course_enrollments (
  course_id   UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (course_id, student_id)
);
CREATE INDEX idx_enrollments_student ON course_enrollments(student_id);

CREATE TABLE groups (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(120) NOT NULL,
  description TEXT         NOT NULL DEFAULT '',
  course_id   UUID         NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  created_by  UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_groups_course_name ON groups(course_id, lower(name));

CREATE TABLE group_members (
  group_id  UUID    NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id   UUID    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_leader BOOLEAN NOT NULL DEFAULT false,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX idx_group_members_user ON group_members(user_id);
CREATE UNIQUE INDEX uq_one_leader_per_group ON group_members(group_id) WHERE is_leader;

-- A student may belong to only one group per course.
CREATE OR REPLACE FUNCTION enforce_one_group_per_course() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM group_members gm
    JOIN groups g ON g.id = gm.group_id
    WHERE gm.user_id = NEW.user_id
      AND gm.group_id <> NEW.group_id
      AND g.course_id = (SELECT course_id FROM groups WHERE id = NEW.group_id)
  ) THEN
    RAISE EXCEPTION 'Student already belongs to another group in this course';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_one_group_per_course
  BEFORE INSERT OR UPDATE OF group_id, user_id ON group_members
  FOR EACH ROW EXECUTE FUNCTION enforce_one_group_per_course();

CREATE TABLE assignments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id       UUID         NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title           VARCHAR(180) NOT NULL,
  description     TEXT         NOT NULL,
  instructions    TEXT         NOT NULL DEFAULT '',
  due_date        TIMESTAMPTZ  NOT NULL,
  onedrive_url    TEXT         NOT NULL DEFAULT '',
  submission_type VARCHAR(12)  NOT NULL DEFAULT 'individual' CHECK (submission_type IN ('individual','group')),
  visibility      VARCHAR(12)  NOT NULL DEFAULT 'all'        CHECK (visibility IN ('all','groups','students')),
  status          VARCHAR(12)  NOT NULL DEFAULT 'published'  CHECK (status IN ('draft','published')),
  created_by      UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_assignments_course_due ON assignments(course_id, due_date);

CREATE TABLE assignment_groups (
  assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  group_id      UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  PRIMARY KEY (assignment_id, group_id)
);
CREATE TABLE assignment_students (
  assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (assignment_id, student_id)
);

CREATE TABLE submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id   UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id      UUID REFERENCES users(id) ON DELETE CASCADE,   -- set for individual work
  group_id        UUID REFERENCES groups(id) ON DELETE CASCADE,  -- set for group work
  submitted_by    UUID REFERENCES users(id) ON DELETE SET NULL,
  submission_url  TEXT        NOT NULL DEFAULT '',
  note            TEXT        NOT NULL DEFAULT '',
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  acknowledged_by UUID REFERENCES users(id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,
  confirmed_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT submission_one_owner CHECK ((student_id IS NULL) <> (group_id IS NULL))
);
CREATE UNIQUE INDEX uq_individual_submission ON submissions(assignment_id, student_id) WHERE student_id IS NOT NULL;
CREATE UNIQUE INDEX uq_group_submission      ON submissions(assignment_id, group_id)   WHERE group_id IS NOT NULL;
CREATE INDEX idx_submissions_assignment ON submissions(assignment_id);

-- Who must submit each assignment. Derived from the targeting rules, so no duplicate data is stored.
CREATE VIEW assignment_recipients AS
  SELECT a.id AS assignment_id, ce.student_id, NULL::uuid AS group_id
    FROM assignments a JOIN course_enrollments ce ON ce.course_id = a.course_id
   WHERE a.submission_type = 'individual' AND a.visibility = 'all'
  UNION ALL
  SELECT a.id, ast.student_id, NULL::uuid
    FROM assignments a JOIN assignment_students ast ON ast.assignment_id = a.id
   WHERE a.submission_type = 'individual' AND a.visibility = 'students'
  UNION ALL
  SELECT a.id, gm.user_id, NULL::uuid
    FROM assignments a
    JOIN assignment_groups ag ON ag.assignment_id = a.id
    JOIN group_members gm ON gm.group_id = ag.group_id
   WHERE a.submission_type = 'individual' AND a.visibility = 'groups'
  UNION ALL
  SELECT a.id, gm.user_id, gm.group_id
    FROM assignments a
    JOIN groups g ON g.course_id = a.course_id
    JOIN group_members gm ON gm.group_id = g.id
   WHERE a.submission_type = 'group' AND a.visibility = 'all'
  UNION ALL
  SELECT a.id, gm.user_id, gm.group_id
    FROM assignments a
    JOIN assignment_groups ag ON ag.assignment_id = a.id
    JOIN group_members gm ON gm.group_id = ag.group_id
   WHERE a.submission_type = 'group' AND a.visibility = 'groups';

-- Status for each student on each assignment: pending, submitted or acknowledged.
-- A group row shares the group's submission, so the leader's acknowledgment appears for every member.
CREATE VIEW assignment_student_status AS
  SELECT r.assignment_id, r.student_id, r.group_id, s.id AS submission_id, s.submitted_at, s.acknowledged_at,
         CASE WHEN s.id IS NULL THEN 'pending'
              WHEN s.acknowledged_at IS NULL THEN 'submitted'
              ELSE 'acknowledged' END AS status
    FROM assignment_recipients r
    LEFT JOIN submissions s
      ON s.assignment_id = r.assignment_id
     AND ((r.group_id IS NOT NULL AND s.group_id = r.group_id)
       OR (r.group_id IS NULL AND s.student_id = r.student_id));

-- Supabase exposes public tables through its API with the anon key. Enabling RLS with no policies
-- blocks that access. The backend connects as the table owner, so it is not affected.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;

-- Security hardening found by the Supabase security advisor.
-- Views run with the caller's permissions, so RLS on the base tables applies to API callers.
ALTER VIEW assignment_recipients SET (security_invoker = true);
ALTER VIEW assignment_student_status SET (security_invoker = true);
-- Fixed search_path so the trigger function cannot be redirected to another schema.
ALTER FUNCTION enforce_one_group_per_course() SET search_path = public;
