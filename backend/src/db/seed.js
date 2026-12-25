import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import {pool} from './pool.js';
dotenv.config();
const run=async()=>{
 const studentHash=await bcrypt.hash('Student123',12),profHash=await bcrypt.hash('Admin123',12);
 const s=(await pool.query(`INSERT INTO users(name,student_employee_id,email,department,session_year,password_hash,role) VALUES('Alex Morgan','2024-0142','student@joineazy.com','Computer Science','2024-25',$1,'student') ON CONFLICT(email) DO UPDATE SET role='student' RETURNING id`,[studentHash])).rows[0];
 const p=(await pool.query(`INSERT INTO users(name,student_employee_id,email,department,password_hash,role) VALUES('Dr. Priya Raman','PRF-1024','admin@joineazy.com','Computer Science',$1,'professor') ON CONFLICT(email) DO UPDATE SET role='professor' RETURNING id`,[profHash])).rows[0];
 const c=(await pool.query(`INSERT INTO courses(course_code,title,description,department,semester,professor_id) VALUES('CS301','Full Stack Web Development','Build modern full-stack applications with React, Express and PostgreSQL.','Computer Science','2026-27',$1) ON CONFLICT(course_code) DO UPDATE SET professor_id=EXCLUDED.professor_id RETURNING id`,[p.id])).rows[0];
 await pool.query("INSERT INTO course_enrollments(course_id,student_id) SELECT $1,id FROM users WHERE role='student' ON CONFLICT DO NOTHING",[c.id]);
 await pool.query('UPDATE groups SET course_id=$1 WHERE course_id IS NULL',[c.id]);
 await pool.query('UPDATE assignments SET course_id=$1 WHERE course_id IS NULL AND created_by=$2',[c.id,p.id]);
 const g=(await pool.query(`INSERT INTO groups(name,description,course_id,created_by) VALUES('Team Alpha','Collaborative full-stack project group.', $1,$2) ON CONFLICT DO NOTHING RETURNING id`,[c.id,s.id]));
 let gid=g.rows[0]?.id;
 if(!gid){gid=(await pool.query('SELECT id FROM groups WHERE name=$1 AND course_id=$2 LIMIT 1',['Team Alpha',c.id])).rows[0]?.id;}
 if(gid)await pool.query('INSERT INTO group_members(group_id,user_id,is_leader) VALUES($1,$2,true) ON CONFLICT DO NOTHING',[gid,s.id]);
 const a=await pool.query(`INSERT INTO assignments(course_id,title,description,instructions,due_date,onedrive_url,submission_type,visibility,status,created_by) SELECT $1,'Build a Course Dashboard','Create a responsive course dashboard with course cards, progress and assignment details.','Submit your source code and a short walkthrough video.',now()+interval '7 days','https://onedrive.live.com/','individual','all','published',$2 WHERE NOT EXISTS(SELECT 1 FROM assignments WHERE title='Build a Course Dashboard' AND course_id=$1)`,[c.id,p.id]);
 console.log('Seed complete: student@joineazy.com / Student123; admin@joineazy.com / Admin123');
};
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>pool.end());
