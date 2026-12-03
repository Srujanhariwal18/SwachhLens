import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.js';
import { getCurrentProfile, updateProfile } from '../controllers/reports.js';
const router=Router();
router.get('/profile',requireAuth,getCurrentProfile);
router.patch('/profile',requireAuth,(req,res,next)=>{
 if(req.body?.name !== undefined) req.body.full_name=req.body.name;
 return updateProfile(req,res,next);
});
export default router;
