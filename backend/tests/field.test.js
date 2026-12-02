import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import field from '../src/routes/field.js';
import {setPool} from '../src/config/database.js';

test('assignment, ownership, and returning only current evidence', async t => {
  const worker = '11111111-1111-4111-8111-111111111111';
  const id = '22222222-2222-4222-8222-222222222222';
  const task = {status:'verified'};
  const client = {
    async query(sql,args) {
      if (sql.includes('FROM waste_reports')) return {rows:[{...task}]};
      if (sql.includes('FROM profiles')) return {rows:args[0]===worker?[{id:worker}]:[]};
      if (sql.includes('UPDATE waste_reports')) {
        Object.assign(task,{worker_id:args[1],status:args[2],proof_version:null});
      }
      return {rows:[]};
    },
    release(){}
  };
  setPool({connect:async()=>client});
  const app=express();
  app.use(express.json(),(req,res,next)=>{
    const id=req.get('test-user');
    req.user={id,role:id==='officer'?'admin':'citizen'};
    next();
  },field);
  app.use((err,req,res,next)=>res.sendStatus(err.statusCode||500));
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>{setPool(null);server.close();});
  await new Promise(resolve=>server.once('listening',resolve));
  async function post(user,path,body={}) {
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/'+id+'/'+path,{
      method:'POST',headers:{'Content-Type':'application/json','test-user':user},body:JSON.stringify(body)
    });
    return res.status;
  }
  assert.equal(await post(worker,'assign',{worker_id:worker}),403);
  assert.equal(await post('officer','assign',{worker_id:worker}),200);
  assert.equal(await post('other','start'),403);
  assert.equal(await post(worker,'start'),200);
  task.proof_version=id;
  assert.equal(await post('officer','assign',{worker_id:worker}),409);
  assert.equal(await post('officer','return',{proof_version:'old',reason:'Blurred'}),409);
  assert.equal(await post('officer','return',{proof_version:id,reason:'Blurred'}),200);
  assert.equal(task.proof_version,null);
});
