import {Router} from 'express';
import {pool} from '../db/pool.js';
import {allowRoles} from '../middleware/auth.js';
const r=Router();
r.get('/',allowRoles('professor'),async(req,res,next)=>{try{const [courses,students,assignments,submissions,groups]=await Promise.all([
 pool.query('SELECT count(*)::int total FROM courses WHERE professor_id=$1',[req.user.id]),
 pool.query('SELECT count(DISTINCT ce.student_id)::int total FROM course_enrollments ce JOIN courses c ON c.id=ce.course_id WHERE c.professor_id=$1',[req.user.id]),
 pool.query('SELECT count(*)::int total FROM assignments WHERE created_by=$1',[req.user.id]),
 pool.query(`SELECT count(*)::int total,count(*) FILTER(WHERE acknowledged_at IS NOT NULL)::int acknowledged FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE a.created_by=$1`,[req.user.id]),
 pool.query('SELECT count(*)::int total FROM groups g JOIN courses c ON c.id=g.course_id WHERE c.professor_id=$1',[req.user.id])
]);res.json({courses:courses.rows[0].total,students:students.rows[0].total,assignments:assignments.rows[0].total,submissions:submissions.rows[0].total,acknowledged:submissions.rows[0].acknowledged,pendingAcknowledgments:submissions.rows[0].total-submissions.rows[0].acknowledged,groups:groups.rows[0].total})}catch(e){next(e)}});
export default r;
