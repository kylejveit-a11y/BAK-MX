// What BAK has learned about a rider: read for each answer, written after it (server/app.ts) and from Account
// (server/rider-surfaces.ts). The rules for what is kept are in shared/rider-learning.ts.
import type {SupabaseClient} from '@supabase/supabase-js';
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
