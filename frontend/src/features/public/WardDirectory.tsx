import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiClient } from '@/lib/api/client';
import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/shared/ui/Button';
type Ward={id:string;ward_number:number;name:string;public_contact_name:string;public_contact_phone:string;office_address:string;overdue:number;resolved:number};
export function WardDirectory() {
 const {role}=useAuth();
 const cache=useQueryClient();
 const [search,setSearch]=useState('');
 const [editing,setEditing]=useState<Ward|null>(null);
 const wards=useQuery({queryKey:['ward-directory'],queryFn:()=>apiClient<Ward[]>('/wards/directory')});
 const save=useMutation({mutationFn:(ward:Ward)=>apiClient('/wards/'+ward.id+'/directory',{method:'PATCH',body:JSON.stringify(ward)}),
 onSuccess:()=>{setEditing(null);void cache.invalidateQueries({queryKey:['ward-directory']});}});
 return <main className="max-w-6xl mx-auto p-5 space-y-6">
   <header><p className="text-sm text-primary font-bold">YOUR NEIGHBORHOOD</p><h1 className="text-3xl font-bold mt-2">Ward information & accountability</h1>
   <p className="text-muted-foreground mt-2">Find your ward contact and see where reports have waited more than two days.</p></header>
   <input className="w-full border rounded-xl p-3 bg-card" aria-label="Search wards" placeholder="Search ward name or number" value={search} onChange={e=>setSearch(e.target.value)}/>
   {wards.isPending && <p role="status">Loading wards...</p>}
   {wards.error && <div role="alert">{wards.error.message}<Button onClick={()=>void wards.refetch()}>Retry</Button></div>}
   <div className="grid md:grid-cols-2 gap-4">
   {wards.data?.filter(w=>(w.name+' '+w.ward_number).toLowerCase().includes(search.toLowerCase())).map(w=><article key={w.id} className="rounded-2xl border bg-card p-6 space-y-3">
     <p className="text-xs text-primary font-bold">WARD {w.ward_number}</p><h2 className="text-xl font-bold">{w.name}</h2>
     <p>{w.public_contact_name || 'Contact not published yet'}</p>
     {w.public_contact_phone && <p>{w.public_contact_phone}</p>}
     <p className="text-muted-foreground">{w.office_address}</p>
     <div className="flex gap-5 text-sm"><span>{w.resolved} resolved</span><strong>{w.overdue} waiting over 2 days</strong></div>
     <Link className="underline text-primary" to="/feed">Explore reports</Link>
     {role==='admin' && <Button variant="outline" onClick={()=>setEditing(w)}>Edit public contact</Button>}
   </article>)}
   </div>
   {editing && <form className="rounded-2xl border bg-card p-6 space-y-4" onSubmit={e=>{e.preventDefault();save.mutate(editing);}}>
     <h2 className="font-bold">Public contact for {editing.name}</h2>
     <p>These details will be visible to everyone. Use municipal contact details.</p>
     {(['public_contact_name','public_contact_phone','office_address'] as const).map((key,i)=><label className="block" key={key}>
       {['Officer name','Office phone','Office address'][i]}<input maxLength={300} className="block border rounded-lg p-2 w-full bg-background" value={editing[key]} onChange={e=>setEditing({...editing,[key]:e.target.value})}/>
     </label>)}
     <p role="alert">{save.error?.message}</p>
     <Button disabled={save.isPending} type="submit">Save contact</Button>
     <Button type="button" variant="outline" onClick={()=>setEditing(null)}>Cancel</Button>
   </form>}
 </main>;
}
