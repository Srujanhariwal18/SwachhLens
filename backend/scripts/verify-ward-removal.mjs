import 'dotenv/config';
import {readFileSync} from 'node:fs';
import {createPool,setPool} from '../src/config/database.js';
import * as reports from '../src/controllers/reports.js';
import * as bins from '../src/controllers/bins.js';
import * as vehicles from '../src/controllers/vehicles.js';
import * as analytics from '../src/controllers/analytics.js';
import * as admin from '../src/controllers/admin.js';
import publicRoutes from '../src/routes/public.js';
const pool=createPool(),client=await pool.connect();
const q=(sql,args)=>client.query(({BEGIN:'SAVEPOINT inner_task',COMMIT:'RELEASE SAVEPOINT inner_task',ROLLBACK:'ROLLBACK TO SAVEPOINT inner_task'})[sql]||sql,args);
setPool({query:q,connect:async()=>({query:q,release(){}})});
let failed=false;
try{
 await client.query('BEGIN');
 if ((await q("SELECT to_regclass('public.wards') AS existing")).rows[0].existing)
   await client.query(readFileSync('../database/migrations/029_remove_ward_system.sql','utf8'));
 const {rows:[user]}=await q("SELECT id,role FROM profiles WHERE role='admin' LIMIT 1");
 const {rows:[report]}=await q("SELECT id,report_number FROM waste_reports WHERE deleted_at IS NULL LIMIT 1");
 const {rows:[category]}=await q('SELECT id FROM waste_categories LIMIT 1');
 const funcs=[reports.getReports,reports.getReportById,reports.exportReportsCsv,reports.getCurrentProfile,bins.getBins,vehicles.getVehicles,analytics.getOverviewAnalytics,analytics.getHotspotAnalytics,analytics.getPerformanceInsights,admin.listUsers];
 for(const path of ['/stats','/reports','/reports/track/:identifier'])funcs.push(publicRoutes.stack.find(x=>x.route?.path===path&&x.route.methods.get)?.route.stack.at(-1).handle);
 const post=publicRoutes.stack.find(x=>x.route?.path==='/reports'&&x.route.methods.post).route.stack.at(-1).handle;
 funcs.push(post,reports.createReport,bins.createBin,vehicles.createVehicle);
 for(const fn of funcs.filter(Boolean)){
  await q('SAVEPOINT check_call');
  try{
   const req={user,query:{limit:'2'},params:{id:report.id,identifier:report.report_number},body:{vehicle_number:'TEST-'+Date.now(),vehicle_type:'compactor',bin_code:'TEST-'+Date.now(),category_id:category.id,latitude:12.9,longitude:77.6,address_description:'Rollback check',description:'Rollback test report'},get:()=>null};
   const res={status(n){if(n>=400)throw Error('HTTP '+n);return this},json(){},setHeader(){},set(){return this},type(){return this},send(){},end(){}};
   await fn(req,res,e=>{throw e});console.log(fn.name||'public endpoint','PASS');
  }catch(e){failed=true;console.log(fn.name||'public endpoint','FAIL',e.message);}
  await q('ROLLBACK TO SAVEPOINT check_call');
 }
}finally{await client.query('ROLLBACK');client.release();await pool.end()}
if(failed)process.exitCode=1;
