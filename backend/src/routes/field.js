import { calculateDistanceMeters } from '../services/duplicateDetection.js';
import {optimizeWaypoints} from '../services/routing.js';
import { Router } from 'express';
import { requireRole } from '../middlewares/auth.js';
import { query, withTransaction } from '../config/database.js';
import { isValidUUID } from '../utils/validation.js';

const router = Router();
const officer = requireRole('admin');
const resident = requireRole('citizen');
function check(condition, message, statusCode = 409) {
  if (!condition) throw Object.assign(new Error(message), {statusCode});
}
const run = fn => async (req,res,next) => {
  try {
    if (req.params.id) check(isValidUUID(req.params.id),'Invalid report.',400);
    res.json({status:'success', data:await fn(req)});
  } catch (error) { next(error); }
};

router.get('/workers', officer, run(async () => (await query(
  "SELECT id,full_name,email FROM profiles WHERE field_worker AND role='citizen' AND is_active ORDER BY full_name"
)).rows));

router.post('/workers', officer, run(async ({body}) => {
  check(typeof body?.email==='string' && typeof body.enabled==='boolean','Specify an email and access setting.',400);
  const result = await query(`UPDATE profiles SET field_worker=$2
    WHERE lower(email)=lower($1) AND role='citizen' AND is_active RETURNING id`,[body.email.trim(),body.enabled]);
  check(result.rows.length,'No active citizen account with this email.',404);
  return result.rows[0];
}));

router.get('/mine', resident, run(async ({user}) => {
  const access = await query('SELECT id FROM profiles WHERE id=$1 AND field_worker AND is_active',[user.id]);
  if (!access.rows.length) return {enabled:false,tasks:[]};
  const {rows} = await query(`SELECT id,report_number,status,address_description,latitude,longitude,
    photo_url,worker_note,proof_version,weight_collected_kg FROM waste_reports WHERE worker_id=$1 AND deleted_at IS NULL
    AND status IN ('assigned','in_progress') ORDER BY created_at`,[user.id]);
  return {enabled:true,tasks:rows.length>1 && rows.length<=100 ? optimizeWaypoints(null,rows).waypoints : rows};
}));

router.post('/:id/check-in', resident, run(({params,user,body}) => withTransaction(async db=>{
  const {latitude,longitude,accuracy}=body || {};
  check([latitude,longitude,accuracy].every(Number.isFinite) && Math.abs(latitude)<=90 &&
    Math.abs(longitude)<=180 && accuracy>=0 && accuracy<=50,'Precise GPS within 50 m accuracy is required.',400);
  const {rows:[task]}=await db.query(`SELECT latitude,longitude FROM waste_reports
    WHERE id=$1 AND worker_id=$2 AND deleted_at IS NULL AND status IN ('assigned','in_progress')
    AND EXISTS(SELECT 1 FROM profiles WHERE id=$2 AND field_worker AND is_active) FOR UPDATE`,[params.id,user.id]);
  check(task,'No active assignment.',403);
  const distance=calculateDistanceMeters(latitude,longitude,+task.latitude,+task.longitude);
  check(distance<=50,'Check in within 50 m of the incident.',400);
  const {rows:[entry]}=await db.query(`INSERT INTO worker_attendance(report_id,worker_id,latitude,longitude,accuracy,distance_m)
    VALUES($1,$2,$3,$4,$5,$6) RETURNING checked_in_at,distance_m`,[params.id,user.id,latitude,longitude,accuracy,distance]);
  return entry;
})));
router.put('/:id/weight',resident,run(async ({params,user,body})=>{
 const kg=body?.weight_collected_kg;
 check(Number.isFinite(kg)&&kg>=0&&kg<=99999999.99,'Invalid collection weight.',400);
 const {rows}=await query(`UPDATE waste_reports SET weight_collected_kg=$3 WHERE id=$1 AND worker_id=$2
 AND deleted_at IS NULL AND status='in_progress' AND proof_version IS NULL
 AND EXISTS (SELECT FROM profiles WHERE id=$2 AND field_worker AND is_active) RETURNING weight_collected_kg`,[params.id,user.id,kg]);
 check(rows.length,'No editable assignment.',403);
 return rows[0];
}));
router.get('/:id', officer, run(async ({params}) => {
  const {rows} = await query(`SELECT r.weight_collected_kg,r.worker_id,r.status,r.worker_note,r.proof_version,p.full_name,
    c.distance_m FROM waste_reports r LEFT JOIN profiles p ON p.id=r.worker_id
    LEFT JOIN report_cleanup_photos c ON c.report_id=r.id AND c.purpose='cleanup'
    WHERE r.id=$1 AND r.deleted_at IS NULL`,[params.id]);
  check(rows.length,'Report unavailable.',404);
  return rows[0];
}));

function change(action) {
  return run(({params,user,body}) => withTransaction(async db => {
    const id = params.id;
    const {rows:[task]} = await db.query(`SELECT status,worker_id,proof_version FROM waste_reports
      WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`,[id]);
    check(task,'Report unavailable.',404);
    let worker = task.worker_id;
    let status = 'in_progress';
    let reason;
    if (action==='return') {
      check(task.status==='in_progress' && task.proof_version && task.proof_version===body?.proof_version &&
        worker!==user.id,'Review the latest submission.');
      check(typeof body.reason==='string' && body.reason.trim() && body.reason.length<=500,'Enter a reason up to 500 characters.',400);
      reason = 'New cleanup evidence requested: '+body.reason.trim();
    } else {
      if (action==='assign') {
        check(['verified','assigned','in_progress'].includes(task.status) && !task.proof_version,'Report unavailable for assignment.');
        worker = body?.worker_id;
        check(isValidUUID(worker) && worker!==user.id,'Choose another worker.',400);
        status = 'assigned';
        reason = 'Assigned to field worker';
      } else {
        check(worker===user.id && task.status==='assigned','No assignment to start.',403);
        reason = 'Field work started';
      }
      const access = await db.query("SELECT id FROM profiles WHERE id=$1 AND field_worker AND is_active AND role='citizen' FOR SHARE",[worker]);
      check(access.rows.length,'Worker access unavailable.',403);
    }
    await db.query(`UPDATE waste_reports SET weight_collected_kg=CASE WHEN worker_id=$2 THEN weight_collected_kg END,
      worker_id=$2,status=$3,worker_note=$4,
      proof_version=NULL,updated_at=now() WHERE id=$1`,[id,worker,status,reason]);
    await db.query(`INSERT INTO report_status_history(report_id,previous_status,new_status,changed_by,reason)
      VALUES ($1,$2,$3,$4,$5)`,[id,task.status,status,user.id,reason]);
    return {status};
  }));
}
router.post('/:id/assign',officer,change('assign'));
router.post('/:id/return',officer,change('return'));
router.post('/:id/start',resident,change('start'));
export default router;
