import { Router } from 'express';
import { randomBytes, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from '../config/database.js';
import { hashToken, requireAuth } from '../middlewares/auth.js';
import { createRateLimiter } from '../middlewares/rateLimiter.js';
import { isConfiguredAdminEmail } from '../config/adminIdentity.js';
import { clerkCitizensEnabled } from '../services/clerkCitizens.js';
const scrypt=promisify(derive), router=Router();
router.use(createRateLimiter({windowMs:60000,max:20,keyPrefix:'auth',message:'Too many authentication requests.'}));
async function session(user,res,status=200) {
  const token=randomBytes(32).toString('hex');
  await query('INSERT INTO auth_sessions (token_hash,profile_id) VALUES ($1,$2)',[hashToken(token),user.id]);
  const {password_hash,...safe}=user;
  res.status(status).json({status:'success',data:{token,user:{...safe,name:safe.full_name}}});
}
router.post('/sign-up',async(req,res,next)=>{
  try {
    if (clerkCitizensEnabled()) return res.status(403).json({ message: 'Create a citizen account through Clerk.' });
    const {name,email,password}=req.body||{};
    if(typeof name!=='string'||!name.trim()||name.length>100||typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||email.length>255||typeof password!=='string'||password.length<8||password.length>128) return res.status(400).json({message:'Enter a name, valid email and password of 8–128 characters.'});
    if (isConfiguredAdminEmail(email)) return res.status(403).json({ message: 'This email is reserved for administrator sign-in.' });
    const salt=randomBytes(16).toString('hex'), hash=(await scrypt(password,salt,64)).toString('hex');
    const result=await query("INSERT INTO profiles (email,full_name,role,password_hash) VALUES ($1,$2,'citizen',$3) RETURNING id,email,full_name,role,is_active",[email.trim().toLowerCase(),name.trim(),`${salt}:${hash}`]);
    await session(result.rows[0],res,201);
  }catch(error){if(error.code==='23505') return res.status(409).json({message:'Email already registered.'});next(error);}
});
router.post('/sign-in',async(req,res,next)=>{
  try {
    const {email,password}=req.body||{};
    if(typeof email!=='string'||typeof password!=='string'||password.length>128) return res.status(400).json({message:'Email and password required.'});
    const result=await query('SELECT id,email,full_name,role,is_active,ward_id,password_hash FROM profiles WHERE LOWER(TRIM(email))=$1',[email.trim().toLowerCase()]);
    const user=result.rows[0], [salt,stored]=(user?.password_hash||`${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
    const actual=await scrypt(password,salt,64), expected=Buffer.from(stored,'hex');
    if(!user?.password_hash||expected.length!==actual.length||!timingSafeEqual(actual,expected)) return res.status(401).json({message:'Invalid email or password.'});
    if(!user.is_active||!['admin','citizen'].includes(user.role)) return res.status(403).json({message:'Account disabled.'});
    if (user.role === 'admin' && !isConfiguredAdminEmail(user.email)) {
      return res.status(403).json({ message: 'This account is not the configured administrator.' });
    }
    if (user.role === 'citizen' && clerkCitizensEnabled()) {
      return res.status(403).json({ message: 'Citizens sign in through Clerk.' });
    }
    await session(user,res);
  }catch(error){next(error);}
});
router.get('/me',requireAuth,(req,res)=>res.json({status:'success',data:req.user}));
router.post('/sign-out', requireAuth, async (req, res, next) => {
  try {
    if (req.user.authProvider === 'local') {
      await query('DELETE FROM auth_sessions WHERE token_hash=$1', [hashToken(req.headers.authorization.slice(7))]);
    }
    res.json({ status: 'success' });
  } catch (error) {
    next(error);
  }
});
export default router;
