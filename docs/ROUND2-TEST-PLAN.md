# Joineazy Round 2 — Manual Test Plan

Run the PostgreSQL database and API, then open the frontend with VS Code Live Server. Use two browser profiles (or separate incognito windows) to test student and professor behavior.

| ID | Role | Test | Expected result |
|---|---|---|---|
| AUTH-01 | Student | Register with name, college ID, email, department, session year and password | Account is created; password is stored as a hash |
| AUTH-02 | Professor | Register with name, department ID, email, department and password | Professor account is created |
| AUTH-03 | Both | Sign in with correct role credentials | JWT is issued and the matching role dashboard opens |
| AUTH-04 | Both | Try invalid password or wrong portal | Validation/error message appears; no session is created |
| COURSE-01 | Professor | Create a course | Course appears in professor course list |
| COURSE-02 | Professor | Enroll a registered student by college ID or email | Student is enrolled in the selected course |
| COURSE-03 | Student | Sign in after enrollment | Course appears as a clickable course card |
| GROUP-01 | Student | Create a group in an enrolled course | Creator is marked as group leader |
| GROUP-02 | Group leader | Add/remove a course-enrolled member | Group membership updates |
| ASSIGN-01 | Professor | Create an individual assignment for all enrolled students | Assignment is published and visible to enrolled students |
| ASSIGN-02 | Professor | Create a group assignment for selected groups | Only selected group members see the assignment |
| ASSIGN-03 | Professor | Edit or delete an assignment | Changes persist in PostgreSQL |
| SUB-01 | Student | Submit an individual assignment with a URL | Submission is recorded for that student |
| SUB-02 | Student | Submit a group assignment as a group member | One shared group submission is recorded |
| SUB-03 | Non-leader group member | Attempt to acknowledge a group submission through the API | API rejects the request with HTTP 403 |
| SUB-04 | Group leader | Acknowledge a group submission | Shared acknowledgment appears for every group member |
| SUB-05 | Student | Acknowledge an individual submission | Only the submitting student can acknowledge it |
| ANALYTICS-01 | Professor | Open dashboard and submission tracking | Course/student counts and submitted/acknowledged statuses are visible |
| UI-01 | Both | Use phone/tablet/desktop viewport | Navigation, forms, cards and tables remain usable and responsive |

## Capture before submission

Record screenshots or a short screen recording of: home and portal selection, student login, student dashboard/course cards, assignment details and submission, professor dashboard/course management, assignment creation, and submission tracking. The optional video should also explain the PostgreSQL relationships and the leader-only acknowledgment rule.
