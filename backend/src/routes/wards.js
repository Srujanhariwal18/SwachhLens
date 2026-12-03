import { query } from '../config/database.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { isValidUUID } from '../utils/validation.js';
import { Router } from 'express';
import { getWards, getWardById } from '../controllers/wards.js';

const router = Router();

router.get('/', getWards);
router.get('/directory', async (req,res,next) => {
  try {
    const {rows}=await query(`SELECT w.id,w.ward_number,w.name,w.public_contact_name,w.public_contact_phone,w.office_address,
      count(r.id) FILTER (WHERE r.status NOT IN ('resolved','rejected') AND r.created_at<now()-interval '2 days')::int AS overdue,
      count(r.id) FILTER (WHERE r.status='resolved')::int AS resolved
      FROM wards w LEFT JOIN waste_reports r ON r.ward_id=w.id AND r.deleted_at IS NULL
      GROUP BY w.id ORDER BY w.ward_number`);
    res.json({status:'success',data:rows});
  } catch(error){next(error);}
});
router.patch('/:id/directory',requireAuth,requireRole('admin'),async(req,res,next)=>{
  try {
    if(!isValidUUID(req.params.id)) return res.status(400).json({message:'Invalid ward.'});
    const fields=['public_contact_name','public_contact_phone','office_address'];
    if(!fields.every(k=>typeof req.body?.[k]==='string' && req.body[k].length<=300))
      return res.status(400).json({message:'Provide contact name, phone and office address, each up to 300 characters.'});
    const {rows}=await query(`UPDATE wards SET public_contact_name=$2,public_contact_phone=$3,office_address=$4,
      updated_at=now() WHERE id=$1 RETURNING id`,[req.params.id,...fields.map(k=>req.body[k].trim())]);
    if(!rows.length)return res.sendStatus(404);
    res.json({status:'success',data:rows[0]});
  }catch(error){next(error);}
});
router.get('/:id', getWardById);

export default router;