// What BAK has learned about a rider: read for each answer, written after it (server/app.ts) and from Account
// (server/rider-surfaces.ts). The rules for what is kept are in shared/rider-learning.ts.
import type {SupabaseClient} from '@supabase/supabase-js';
import {markAsked,partsToAskAbout} from '../shared/part-follow-up.ts';
import {insightsForPrompt,noteKey,MAX_IN_PROMPT,MAX_KEPT,type RiderInsight,type RiderNote} from '../shared/rider-learning.ts';

const FIELDS='id,kind,area,note,source,times,updated_at';
/** The notes each answer is given. A table that cannot be read never blocks the answer. */
export async function riderLearned(db:SupabaseClient,owner:string){
 try{const {data}=await db.from('rider_insights').select('kind,area,note,source,times').eq('user_id',owner).order('updated_at',{ascending:false}).limit(MAX_IN_PROMPT);return insightsForPrompt((data??[]) as RiderInsight[]);}catch{return [];}
}
/** Save notes for a rider. A note that says what an existing one says is counted again instead of stored twice; a rider at
 *  the cap keeps what they have (their oldest note is never dropped without them). Returns the rows as stored. */
export async function saveRiderNotes(admin:SupabaseClient,owner:string,notes:RiderNote[],source:'rider'|'ask_bak',ref:{request_id?:string;bike_id?:string|null}={}):Promise<RiderInsight[]>{
 const out:RiderInsight[]=[];if(!notes.length)return out;
 const now=new Date().toISOString();
 const {count}=await admin.from('rider_insights').select('id',{count:'exact',head:true}).eq('user_id',owner);let have=count??0;
 for(const n of notes){
  const key=noteKey(n.note).slice(0,200);if(!key)continue;
  const {data:existing}=await admin.from('rider_insights').select('id,times').eq('user_id',owner).eq('note_key',key).maybeSingle();
  if(existing){const {data}=await admin.from('rider_insights').update({times:(existing as {times:number}).times+1,updated_at:now}).eq('id',(existing as {id:string}).id).eq('user_id',owner).select(FIELDS).maybeSingle();if(data)out.push(data as RiderInsight);continue;}
  if(have>=MAX_KEPT)continue;
  const {data}=await admin.from('rider_insights').insert({user_id:owner,kind:n.kind,area:n.area,note:n.note,note_key:key,source,request_id:ref.request_id??null,bike_id:ref.bike_id??null}).select(FIELDS).maybeSingle();
  if(data){out.push(data as RiderInsight);have++;}
 }
 return out;
}

/** The last thing BAK told this rider to change on this bike, when they have not been back since: asked about once, at
 *  the start of their next conversation, so BAK learns how its advice worked out. Only when that answer is between
 *  12 hours and 30 days old, was the latest one for the bike, and carried setup changes. Best effort. */
export async function pendingFollowUp(db:SupabaseClient,owner:string,bikeId:string|null|undefined,now=Date.now()){
 if(!bikeId)return null;
 try{
  const {data}=await db.from('ai_requests').select('response,completed_at').eq('user_id',owner).eq('state','complete').eq('bike_snapshot->>id',bikeId).order('completed_at',{ascending:false}).limit(1);
  const last=(data??[])[0] as {response?:{setup_changes?:{component?:string;setting?:string;change?:string}[];next_step?:{action?:string}|null};completed_at?:string}|undefined;
  const age=last?.completed_at?now-new Date(last.completed_at).getTime():0;
  if(!last||age<12*3600e3||age>30*86400e3)return null;
  const changes=(last.response?.setup_changes??[]).slice(0,4).map(c=>[c.component,c.setting,c.change].filter(Boolean).join(' ')).filter(Boolean);
  if(!changes.length)return null;
  return {advised:changes,days_ago:Math.max(1,Math.round(age/86400e3))};
 }catch{return null;}
}

/** Everything BAK should ask this rider about once at the start of a conversation: the setup change it last gave and
 *  any part fitted a week or more ago. Parts handed over are marked asked straight away, so they are never raised twice. */
export async function followUpFor(admin:SupabaseClient,owner:string,bike:{id:string;configuration?:Record<string,unknown>|null}|null|undefined,now=Date.now()){
 if(!bike)return null;
 const advised=await pendingFollowUp(admin,owner,bike.id,now);
 let parts:ReturnType<typeof partsToAskAbout>=[];
 try{
  parts=partsToAskAbout(bike.configuration,now);
  if(parts.length){
   const {data}=await admin.from('bikes').select('configuration').eq('id',bike.id).eq('user_id',owner).maybeSingle();
   const cfg=((data as {configuration?:Record<string,unknown>}|null)?.configuration??{}) as Record<string,unknown>;
   await admin.from('bikes').update({configuration:{...cfg,parts_asked:markAsked(cfg,parts.map(p=>p.key),new Date(now).toISOString().slice(0,10))}}).eq('id',bike.id).eq('user_id',owner);
  }
 }catch{parts=[];}
 if(!advised&&!parts.length)return null;
 return {...(advised??{}),...(parts.length?{parts_fitted:parts.map(p=>({part:p.part,days_ago:p.days_ago}))}:{})};
}
