import {Router} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {z} from 'zod';
import {pool} from '../db/pool.js';
import {authenticate} from '../middleware/auth.js';
const router=Router();
const DUMMY_HASH=bcrypt.hashSync('timing-equaliser-password',12);
const registerSchema=z.object({name:z.string().min(2).max(100),studentOrEmployeeId:z.string().min(3).max(40),email:z.string().email().max(180),department:z.string().min(2).max(120),password:z.string().min(8).max(100),sessionYear:z.string().max(20).optional(),role:z.enum(['student','professor'])});
router.post('/register',async(req,res,next)=>{try{
 const v=registerSchema.parse(req.body); const email=v.email.trim().toLowerCase();
 const exists=await pool.query('SELECT id FROM users WHERE email=$1 OR student_employee_id=$2',[email,v.studentOrEmployeeId.trim()]);
 if(exists.rowCount)return res.status(409).json({message:'Email or college/department ID is already registered'});
 const hash=await bcrypt.hash(v.password,12);
 const result=await pool.query(`INSERT INTO users(name,student_employee_id,email,department,session_year,password_hash,role) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,name,student_employee_id,email,department,session_year,role`,[v.name.trim(),v.studentOrEmployeeId.trim(),email,v.department,v.role==='student'?(v.sessionYear||null):null,hash,v.role]);
 res.status(201).json({message:'Account created successfully. You can now sign in.',user:result.rows[0]});
 }catch(e){next(e)}});
router.post('/login',async(req,res,next)=>{try{
 const {email,password,role,studentOrEmployeeId}=req.body||{};
 if(!email||!password||!['student','professor'].includes(role))return res.status(400).json({message:'Email, password and portal role are required'});
 if(role==='professor'&&!studentOrEmployeeId)return res.status(400).json({message:'Department ID is required'});
 const q=role==='professor'?await pool.query('SELECT * FROM users WHERE email=$1 AND student_employee_id=$2',[String(email).trim().toLowerCase(),String(studentOrEmployeeId).trim()]):await pool.query('SELECT * FROM users WHERE email=$1',[String(email).trim().toLowerCase()]);
 const user=q.rows[0]; const ok=await bcrypt.compare(String(password),user?user.password_hash:DUMMY_HASH); if(!user||!ok||user.role!==role)return res.status(401).json({message:'Invalid email, ID or password'});
 const token=jwt.sign({id:user.id,role:user.role,email:user.email},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'1d',algorithm:'HS256'});
 res.json({token,redirectTo:user.role==='professor'?'/professor/overview':'/student/overview',user:{id:user.id,name:user.name,studentOrEmployeeId:user.student_employee_id,email:user.email,department:user.department,sessionYear:user.session_year,role:user.role}});
 }catch(e){next(e)}});
router.get('/me',authenticate,async(req,res,next)=>{try{const q=await pool.query('SELECT id,name,student_employee_id,email,department,session_year,role FROM users WHERE id=$1',[req.user.id]);if(!q.rowCount)return res.status(404).json({message:'User not found'});res.json({user:q.rows[0]})}catch(e){next(e)}});
export default router;
