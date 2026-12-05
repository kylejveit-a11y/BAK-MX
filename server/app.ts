import {stampPartsAdded} from '../shared/part-follow-up.ts';
import {followUpFor} from './rider-learning.ts';
import {pendingFollowUp,riderLearned,saveRiderNotes} from './rider-learning.ts';
import {handleWhereToRide} from './where-to-ride.ts';
import {appContext} from './app-context.ts';
import {handleRiderManuals,riderManualExcerpts} from './rider-manuals.ts';
import {handleRiderVideos} from './rider-videos.ts';
import {handlePhotoEdits} from './photo-edits.ts';
import {handleRiderPhotos,photoLinks,pick,requireOwnPhotos,PHOTO_BUCKET} from './rider-photos.ts';
import {createInput,createRecord} from './create-record.ts';
import {aiAccessMode} from './ai-access.ts';
import {comparisonClaims,getBikeClaims,mergeSearchResults,searchBikeClaims} from './claims.ts';
import {supplementalLookups} from './answer-guards.ts';
import {bikeKnowledge,comparisonKnowledge} from './knowledge.ts';
import {trackContext} from './tracks.ts';
import {handleCoaching,coachingHistory,beforeClip} from './coaching.ts';
import {collectPages} from './pagination.ts';
import {ZodError,z} from 'zod';
import {RIDE_LIST,rideRow,rideSchema} from './rides.ts';
import type {Bike,Claim,Message} from '../shared/types.ts';
import {authenticate,adminDb,checked,configured} from './database.ts';
import {HttpError,readJson,bikeSchema,serviceSchema,conversationSchema,chatSchema,uuid} from './validation.ts';
import {raceForecast,raceTrackAt} from './weather.ts';
import {applicableClaims,generateAnswer,planSpecLookups,raceLookups,PROMPT_VERSION,type RiderPreferences,warmAnswerCache} from './engineering.ts';
import type {SupabaseClient} from '@supabase/supabase-js';
import {handleBilling,hasPaidAccess,prepareAccountDeletion} from './billing.ts';
import {resolveTier,unlimitedAccess,usageFor,reserveQuestion,ensureTrial,startNextTrialSet} from './plans.ts';
import {smallTalkKind,smallTalkReply} from '../shared/small-talk.ts';
import {gapIsForBike} from '../shared/bike-identity.ts';
import {limitMessage,canCoachClips,CLIP_PRO_NOTE,CLIP_USED_NOTE,CLIPS_MONTHLY,FREE_BIKES,canAddBike,SECOND_BIKE_STATUS,SECOND_BIKE_MESSAGE} from '../shared/plans.ts';
import {monthStart} from '../shared/voice.ts';
import {handleMobileBilling} from './mobile-billing.ts';
import {handleRiderSurfaces} from './rider-surfaces.ts';
import {handleInvites,rewardJoin,runInviteCron} from './invites.ts';
import {handleVoice} from './voice.ts';
import {handleTrackReports} from './track-reports.ts';
import {handleTrackCheckins} from './track-checkins.ts';
import {handleTrackHistory} from './track-history.ts';
import {clearFinishedShares,handlePublicShare,handleRideShares,runSafetyCron} from './ride-shares.ts';
import {cronAuthorized,inBackground} from './notifications.ts';
// Tables with column-level grants: the export reads only the columns a rider may see (the share link's secret never leaves).
const EXPORT_COLUMNS:Record<string,string>={ride_shares:'id,user_id,rider_name,created_at,expires_at,ended_at,back_by,alert_at,alerted_at,all_clear_at,track_name,last_lat,last_lng,last_accuracy_m,last_at',safety_contacts:'id,user_id,name,phone,email,introduced_at,created_at'};
import {handleTuningNotes} from './tuning-notes.ts';
import {handleFuelProfiles} from './fuel-profiles.ts';
import {exchangeAppleCode,revokeAppleSignIn} from './apple-sign-in.ts';
import {handleNotifications,handleNotificationCron} from './notifications.ts';
import {handleModeration} from './moderation.ts';
import {DEFAULT_PARTNERS} from '../shared/store-partner.ts';
import {runLinkCheck} from './link-check.ts';
import {handleEvalCatalog,syncStoreCatalog} from './store-catalog.ts';
import {handleEval,handleEvalPhotoEdit} from './eval-access.ts';
import {proceduresForBike} from '../shared/procedures.ts';
import {exactBikeScope} from '../shared/bike-identity.ts';
import {physicsFor} from './physics-context.ts';
import {riderWearFor} from './rider-wear.ts';
export function json(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
/** The first validation problem in plain words when we wrote it ("An event cannot end before it starts"); zod's own
 *  wording ("Required", "Invalid uuid") becomes a plain prompt instead. */
export function friendlyIssue(e:ZodError){const m=e.issues[0]?.message??'';return m&&!/^(Required|Invalid|Expected|String must|Number must|Array must|Unrecognized|Too (small|big))/i.test(m)?m:'Some details are missing or not valid. Check the form and try again.';}
/** The rider's answer preferences, or null (BAK's defaults) when none are saved or they can't be read. */
async function riderPreferences(db:SupabaseClient,owner:string):Promise<RiderPreferences|null>{try{const {data}=await db.from('rider_preferences').select('units,answer_length,tone').eq('user_id',owner).maybeSingle();return (data as RiderPreferences|null)??null;}catch{return null;}}
export async function handleRequest(req:Request):Promise<Response>{try{return await route(req);}catch(e){if(e instanceof ZodError)return json({error:friendlyIssue(e),issues:e.issues.map(i=>({path:i.path,message:i.message}))},400);if(e instanceof HttpError)return json({error:e.message},e.status);return json({error:'Service temporarily unavailable'},503);}}
async function route(req:Request):Promise<Response>{const url=new URL(req.url),originalPath=url.pathname.replace(/\/$/,''),method=req.method;
 let path=originalPath;
 if(path==='/api/services')path='/api/service-events';
 if(path==='/api/messages')path='/api/conversations/'+uuid.parse(url.searchParams.get('conversation_id'))+'/messages';
 if(path==='/api/bikes'&&(method==='PATCH'||method==='DELETE'))path='/api/bikes/'+uuid.parse(url.searchParams.get('id'));
 if(path==='/api/service-events'&&method==='DELETE')path+='/'+uuid.parse(url.searchParams.get('id'));
 if(path==='/api/conversations'&&method==='DELETE')path+='/'+uuid.parse(url.searchParams.get('id'));
 if(path==='/api/health'&&method==='GET'){const ready=configured()&&Boolean(process.env.OPENAI_API_KEY&&process.env.OPENAI_MODEL);return json({status:ready?'configured':'not_ready',ready},ready?200:503);}
 if((path==='/api/billing/webhook'&&method==='POST')||(path==='/api/billing/price'&&method==='GET')||(path==='/api/billing/plans'&&method==='GET')){return await handleBilling(req,null,null)??json({error:'Not found'},404);}
 if(path==='/api/mobile/webhook'&&method==='POST')return await handleMobileBilling(req,null)??json({error:'Not found'},404);
 if(path==='/api/eval/ask'&&method==='POST')return await handleEval(req);
 if(path==='/api/eval/photo-edit'&&method==='POST')return await handleEvalPhotoEdit(req);
 if(path==='/api/eval/catalog'&&method==='POST')return await handleEvalCatalog(req);
 // Vercel Cron: scheduled notifications. Checked against CRON_SECRET, not a rider's sign-in.
 if(path==='/api/cron/notifications'&&(method==='GET'||method==='POST')){const res=await handleNotificationCron(req);if(res.status<400){await clearFinishedShares();await runInviteCron().catch(()=>{});}return res;}
 // Stored product pages: a few checked each run, so a dead page is found before a rider taps it.
 if(path==='/api/cron/link-check'&&(method==='GET'||method==='POST')){
  if(!cronAuthorized(req.headers.get('authorization'),process.env.CRON_SECRET))return json({error:'Not authorized'},401);
  return json(await runLinkCheck());
 }
 // Store catalogue: copy the partner store's products in, a slice per run, once a day.
 if(path==='/api/cron/store-catalog'&&(method==='GET'||method==='POST')){
  if(!cronAuthorized(req.headers.get('authorization'),process.env.CRON_SECRET))return json({error:'Not authorized'},401);
  return json(await syncStoreCatalog());
 }
 // Ride safety: every minute, alert the contacts of riders 30 minutes past their back-by time. Same cron secret.
 if(path==='/api/cron/ride-safety'&&(method==='GET'||method==='POST')){
  if(!cronAuthorized(req.headers.get('authorization'),process.env.CRON_SECRET))return json({error:'Not authorized'},401);
  const r=await runSafetyCron(adminDb());await clearFinishedShares();
  // Every 20 minutes, unless a rider's answer already refreshed it: keep the answer briefing in the provider's cache.
  if(new Date().getUTCMinutes()%20===0){
   try{const recent=await adminDb().from('ai_requests').select('id',{count:'exact',head:true}).eq('state','complete').gte('completed_at',new Date(Date.now()-15*60000).toISOString());
    if(!recent.count){const usage=await warmAnswerCache();console.log('[ask-bak] keep-warm',JSON.stringify(usage));}}
   catch(e){console.error('[ask-bak] keep-warm error',String((e as Error)?.message??e));}
  }
  return json(r);
 }
 // Store partner links: which stores' links go through a partner address. STORE_PARTNERS=off turns them all back into plain links.
 if(path==='/api/partners'&&method==='GET')return json({partners:process.env.STORE_PARTNERS==='off'?[]:DEFAULT_PARTNERS});
 // Safety share link: the public page reads it with no sign-in (the link's secret is the key).
 if(path==='/api/share'&&method==='GET')return await handlePublicShare(url);
 const {db,user,token}=await authenticate(req);
 if(path.startsWith('/api/mobile/'))return await handleMobileBilling(req,user)??json({error:'Not found'},404);
 if(path.startsWith('/api/billing/')){return await handleBilling(req,user,db)??json({error:'Not found'},404);}
 const owner=user.id;
 {const manuals=await handleRiderManuals(req,path,method,url,owner,db);if(manuals)return manuals;}
 {const photos=await handleRiderPhotos(req,path,method,url,owner,db);if(photos)return photos;}
 {const videos=await handleRiderVideos(req,path,method,url,owner,db);if(videos)return videos;}
 {const edits=await handlePhotoEdits(req,path,method,url,owner,db);if(edits)return edits;}
 {const coaching=await handleCoaching(req,path,method,url,owner,db);if(coaching)return json(coaching);}
 if(path==='/api/bikes'){
  if(method==='GET')return json(checked(await db.from('bikes').select('*').eq('user_id',owner).order('created_at',{ascending:false})));
  if(method==='POST'){const input=createInput(await readJson(req)),data=bikeSchema.parse(input.data);
   // One bike on the free plan (shared/plans.ts). A retry of a bike already saved is not a second bike.
   {const mine=(checked(await db.from('bikes').select('id').eq('user_id',owner).limit(50))??[]) as {id:string}[],others=mine.filter(b=>b.id!==input.id).length;
    if(others>=FREE_BIKES&&!mine.some(b=>b.id===input.id)){const tier=await hasPaidAccess(owner)?await resolveTier(owner):'free';if(!canAddBike(tier,others)&&!await unlimitedAccess(owner))throw new HttpError(SECOND_BIKE_STATUS,SECOND_BIKE_MESSAGE);}}
   const saved=await createRecord(db,'bikes',owner,data,input.id);if(!saved.replayed)inBackground(()=>rewardJoin(owner));return json(saved.record,saved.replayed?200:201);}
 }
 const bikeMatch=path.match(/^\/api\/bikes\/([^/]+)$/);
 if(bikeMatch){const id=uuid.parse(bikeMatch[1]);if(method==='PUT'||method==='PATCH'){const data=bikeSchema.parse(await readJson(req));/* the day each part first appears on the build sheet is kept server-side (shared/part-follow-up.ts) */const before=checked(await db.from('bikes').select('configuration').eq('id',id).eq('user_id',owner).maybeSingle()) as {configuration?:Record<string,unknown>}|null;if(before&&data.configuration)data.configuration=stampPartsAdded(before.configuration,data.configuration as Record<string,unknown>,new Date().toISOString().slice(0,10));const bike=checked(await db.from('bikes').update({...data,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',owner).select().maybeSingle());if(!bike)throw new HttpError(404,'Bike not found');return json(bike);}if(method==='DELETE'){const rows=checked(await db.from('bikes').delete().eq('id',id).eq('user_id',owner).select('id'));if(!rows?.length)throw new HttpError(404,'Bike not found');return json({deleted:true});}}
 if(path==='/api/service-events'){
  if(method==='GET'){let query=db.from('service_events').select('*').eq('user_id',owner).order('performed_at',{ascending:false});if(url.searchParams.has('bike_id'))query=query.eq('bike_id',uuid.parse(url.searchParams.get('bike_id')));return json(checked(await query));}
  if(method==='POST'){const input=createInput(await readJson(req)),data=serviceSchema.parse(input.data);const bike=checked(await db.from('bikes').select('id').eq('id',data.bike_id).eq('user_id',owner).maybeSingle());if(!bike)throw new HttpError(404,'Bike not found');const saved=await createRecord(db,'service_events',owner,data,input.id);return json(saved.record,saved.replayed?200:201);}
 }
 // Ride tracking and lap timing. The phone sends the recorded points; the laps and totals are worked out here, so every
 // phone gets the same answer, and only the totals and a thinned route are kept. Free on every plan.
 if(path==='/api/rides'){
  if(method==='GET'){let query=db.from('rides').select(RIDE_LIST).eq('user_id',owner).order('started_at',{ascending:false}).limit(200);if(url.searchParams.has('bike_id'))query=query.eq('bike_id',uuid.parse(url.searchParams.get('bike_id')));return json(checked(await query));}
  if(method==='POST'){const data=rideSchema.parse(await readJson(req));
   if(data.bike_id){const bike=checked(await db.from('bikes').select('id').eq('id',data.bike_id).eq('user_id',owner).maybeSingle());if(!bike)throw new HttpError(404,'Bike not found');}
   const row=rideRow(data);if(!row)throw new HttpError(422,'That ride was too short to save. Record at least a minute of riding.');
   const admin=adminDb(),saved=await admin.from('rides').upsert({...row,user_id:owner},{onConflict:'user_id,started_at',ignoreDuplicates:true}).select(RIDE_LIST).maybeSingle();
   if(saved.error)throw new HttpError(500,'The ride could not be saved. Try again.');
   // sent twice (a retry after a dropped connection): hand back the one already saved
   const ride=saved.data??checked(await db.from('rides').select(RIDE_LIST).eq('user_id',owner).eq('started_at',row.started_at).maybeSingle());
   return json(ride,saved.data?201:200);}
 }
 const rideMatch=path.match(/^\/api\/rides\/([^/]+)$/);
 if(rideMatch&&method==='GET'){const ride=checked(await db.from('rides').select('*').eq('id',uuid.parse(rideMatch[1])).eq('user_id',owner).maybeSingle());if(!ride)throw new HttpError(404,'Ride not found');return json(ride);}
 if(rideMatch&&method==='DELETE'){const rows=checked(await db.from('rides').delete().eq('id',uuid.parse(rideMatch[1])).eq('user_id',owner).select('id'));if(!rows?.length)throw new HttpError(404,'Ride not found');return json({deleted:true});}
 const serviceMatch=path.match(/^\/api\/service-events\/([^/]+)$/);if(serviceMatch&&method==='DELETE'){const rows=checked(await db.from('service_events').delete().eq('id',uuid.parse(serviceMatch[1])).eq('user_id',owner).select('id'));if(!rows?.length)throw new HttpError(404,'Service event not found');return json({deleted:true});}
 if(path==='/api/conversations'){
  if(method==='GET'){let query=db.from('conversations').select('*').eq('user_id',owner).order('updated_at',{ascending:false});if(url.searchParams.get('bike_id')==='none')query=query.is('bike_id',null);else if(url.searchParams.has('bike_id'))query=query.eq('bike_id',uuid.parse(url.searchParams.get('bike_id')));return json(checked(await query));}
  if(method==='POST'){const input=createInput(await readJson(req)),data=conversationSchema.parse(input.data);if(data.bike_id){const bike=checked(await db.from('bikes').select('id').eq('id',data.bike_id).eq('user_id',owner).maybeSingle());if(!bike)throw new HttpError(404,'Bike not found');}const saved=await createRecord(db,'conversations',owner,data,input.id);return json(saved.record,saved.replayed?200:201);}
 }
 const convMatch=path.match(/^\/api\/conversations\/([^/]+)(\/messages)?$/);if(convMatch){const id=uuid.parse(convMatch[1]);if(convMatch[2]&&method==='GET'){const conversation=checked(await db.from('conversations').select('id').eq('id',id).eq('user_id',owner).maybeSingle());if(!conversation)throw new HttpError(404,'Conversation not found');const rows=await collectPages<Message&{photo_ids?:string[]}>((from,to)=>db.from('messages').select('*',{count:'exact'}).eq('conversation_id',id).eq('user_id',owner).order('created_at',{ascending:true}).order('role',{ascending:false}).order('id',{ascending:true}).range(from,to),{label:'Conversation history',key:r=>r.id});const links=await photoLinks(rows.flatMap(r=>r.photo_ids??[]));return json(rows.map(r=>r.photo_ids?.length?{...r,photos:pick(links,r.photo_ids)}:r));}if(!convMatch[2]&&method==='DELETE'){const rows=checked(await db.from('conversations').delete().eq('id',id).eq('user_id',owner).select('id'));if(!rows?.length)throw new HttpError(404,'Conversation not found');return json({deleted:true});}}
 async function getClaims(bike:Bike){return getBikeClaims(db,bike);}
 if(path==='/api/coverage'&&method==='GET'){const id=uuid.parse(url.searchParams.get('bike_id'));const bike=checked(await db.from('bikes').select('*').eq('id',id).eq('user_id',owner).maybeSingle()) as Bike|null;if(!bike)throw new HttpError(404,'Bike not found');const scope={...exactBikeScope(bike),status:'VERIFIED',has_conflict:false};const count=async(filter?:(q:any)=>any)=>{let q=db.from('claims').select('id',{count:'exact',head:true}).match(scope);if(filter)q=filter(q);const r=await q;if(r.error||r.count===null)throw new HttpError(503,'Coverage could not be read');return r.count;};const [specs,suspension,torque,catalogs]=await Promise.all([count(),count(q=>q.or('domain.eq.suspension,property.in.(compression_damping,rebound_damping,low_speed_compression,high_speed_compression,rider_sag,static_sag,spring_rate,air_pressure)')),count(q=>q.or('property.eq.torque,statement.ilike.*Nm*,statement.ilike.*N·m*')),db.from('part_catalogs').select('complete,part_count').match(exactBikeScope(bike)).order('complete',{ascending:false}).limit(1)]);const catalog=(checked(catalogs) as {complete:boolean;part_count:number}[]|null)?.[0]??null;return json({specs,suspension_settings:suspension,torque_values:torque,parts_catalog:catalog?{complete:catalog.complete,part_count:catalog.part_count}:null,workshop_guides:proceduresForBike(bike).length});}
 if(path==='/api/claims/search'&&method==='GET'){const id=uuid.parse(url.searchParams.get('bike_id')),query=(url.searchParams.get('q')??'').trim().slice(0,200);const bike=checked(await db.from('bikes').select('*').eq('id',id).eq('user_id',owner).maybeSingle()) as Bike|null;if(!bike)throw new HttpError(404,'Bike not found');return json(query?await searchBikeClaims(db,bike,[query]):[]);}
 if(path==='/api/claims'&&method==='GET'){const id=uuid.parse(url.searchParams.get('bike_id'));const bike=checked(await db.from('bikes').select('*').eq('id',id).eq('user_id',owner).maybeSingle()) as Bike|null;if(!bike)throw new HttpError(404,'Bike not found');const claims=await getClaims(bike);return json(claims);}
 if(path==='/api/entitlement'&&method==='GET'){
  const [web,store]=await Promise.all([db.from('subscriptions').select('status,current_period_end,cancel_at_period_end').eq('user_id',owner).maybeSingle(),db.from('mobile_entitlements').select('status,current_period_end,store').eq('user_id',owner).maybeSingle()]);
  const native=checked(store),website=checked(web);
  if(native?.status==='active'&&native.current_period_end&&Date.parse(native.current_period_end)>Date.now())return json({...native,cancel_at_period_end:false,billing_provider:'store'});
  return json({...website??{status:'none',current_period_end:null,cancel_at_period_end:false},billing_provider:'web'});
 }
 if(path==='/api/usage'&&method==='GET'){
  // Plan, today's included questions and credit balance. Paid status is refreshed from the provider first when it is stale.
  const tier=await hasPaidAccess(owner)?await resolveTier(owner):'free',mode=aiAccessMode();await ensureTrial(owner,tier);return json({...await usageFor(owner,tier,mode),access_mode:mode});
 }
 if(path==='/api/usage/next-set'&&method==='POST'){
  const tier=await hasPaidAccess(owner)?await resolveTier(owner):'free';if(tier!=='free')throw new HttpError(409,'Free question sets are part of the Free plan.');
  const n=await startNextTrialSet(owner);if(n===-1)throw new HttpError(409,'You still have questions left in this set.');if(n===0)throw new HttpError(409,"You've used all your free sets. Add a credit pack or choose a plan to keep asking BAK.");
  return json({...await usageFor(owner,tier,aiAccessMode()),started_set:n});
 }
 if(path==='/api/chat'&&method==='POST'){
  const data=chatSchema.parse(await readJson(req));const admin=adminDb();
  checked(await admin.from('ai_requests').update({state:'failed',error_code:'worker_timeout',completed_at:new Date().toISOString()}).eq('user_id',owner).eq('state','processing').lt('created_at',new Date(Date.now()-300000).toISOString()));
  const existing=checked(await admin.from('ai_requests').select('user_id,conversation_id,input,state,response,assistant_message_id').eq('request_id',data.request_id).maybeSingle());
  if(existing){if(existing.user_id!==owner||existing.conversation_id!==data.conversation_id||existing.input!==data.message)throw new HttpError(409,'That message was already sent. Start a new message.');if(existing.state==='complete'){const message=checked(await db.from('messages').select('*').eq('id',existing.assistant_message_id).eq('user_id',owner).single());return json({request_id:data.request_id,response:existing.response,message});}if(existing.state==='processing')throw new HttpError(409,'This request is still processing. Check conversation history before retrying.');}
  // A request recorded as failed produced no answer, so the same rider sending the same question again is a retry, not a duplicate. It is re-run under the same ID.
  const rerun=Boolean(existing);
  if(!process.env.OPENAI_API_KEY||!process.env.OPENAI_MODEL)throw new HttpError(503,'AI is not configured');
  // Plan rules: Free riders use their trial sets and any credits; Premium and Pro get their daily allowance, then credits.
  const paid=await hasPaidAccess(owner),tier=paid?await resolveTier(owner):'free',mode=aiAccessMode();await ensureTrial(owner,tier);
  if(data.media?.kind==='clip'&&!canCoachClips(tier))throw new HttpError(403,CLIP_PRO_NOTE);
  // Premium's clips are a monthly preview of Pro's. A re-run of a clip already sent is not counted again; riders with full access are never held to it.
  if(data.media?.kind==='clip'&&CLIPS_MONTHLY[tier]!==null&&!existing&&!await unlimitedAccess(owner)){const used=await admin.from('messages').select('id',{count:'exact',head:true}).eq('user_id',owner).eq('role','user').eq('media->>kind','clip').gte('created_at',monthStart());if((used.count??0)>=(CLIPS_MONTHLY[tier]??0))throw new HttpError(403,CLIP_USED_NOTE);}
  const conversation=checked(await db.from('conversations').select('*').eq('id',data.conversation_id).eq('user_id',owner).maybeSingle());if(!conversation)throw new HttpError(404,'Conversation not found');
  const photoIds=data.photo_ids??[];await requireOwnPhotos(owner,photoIds,'chat');
  // A conversation without a build is a general question: no saved bike, no published-value lookup.
  const bike=conversation.bike_id?checked(await db.from('bikes').select('*').eq('id',conversation.bike_id).eq('user_id',owner).single()) as Bike:null;
  // Context is bounded explicitly; do not silently drop previous tests or imply complete continuity.
  const history=await collectPages<Message>((from,to)=>db.from('messages').select('*',{count:'exact'}).eq('conversation_id',data.conversation_id).eq('user_id',owner).order('created_at',{ascending:true}).order('role',{ascending:false}).order('id',{ascending:true}).range(from,to),{label:'Diagnostic context',maxBytes:120000,key:r=>r.id});
  if(JSON.stringify(history).length>120000)throw new HttpError(409,'This diagnostic conversation reached its context limit. Save the history and start a new conversation including prior tests and results.');
  const lock=rerun?await admin.from('ai_requests').update({state:'processing',error_code:null,completed_at:null,created_at:new Date().toISOString(),bike_snapshot:bike,claims_snapshot:[],photo_ids:photoIds,media:data.media??null,model:process.env.OPENAI_MODEL,prompt_version:PROMPT_VERSION}).eq('request_id',data.request_id).eq('user_id',owner).eq('state','failed'):await admin.from('ai_requests').insert({request_id:data.request_id,user_id:owner,conversation_id:data.conversation_id,input:data.message,state:'processing',bike_snapshot:bike,claims_snapshot:[],photo_ids:photoIds,media:data.media??null,model:process.env.OPENAI_MODEL,prompt_version:PROMPT_VERSION});
  if(lock.error){if(lock.error.code==='23505')throw new HttpError(409,'A request is already processing for this conversation');throw new HttpError(503,'Could not reserve request');}
  type Emit=(event:Record<string,unknown>)=>void;
  const run=async(emit:Emit)=>{
   // "Thanks", "hey" or a pasted email address: a short reply from the server, free, with no AI call.
   const talk=data.guided||data.race?null:smallTalkKind(data.message,photoIds.length>0||!!data.media);
   if(talk){
    checked(await admin.rpc('complete_ai_request',{p_user_id:owner,p_request_id:data.request_id,p_response:smallTalkReply(talk,bike?`${bike.model_year} ${bike.manufacturer} ${bike.model}`:null),p_raw_output:{bakmx_small_talk:talk}}));
    const done=checked(await admin.from('ai_requests').select('assistant_message_id,response').eq('request_id',data.request_id).single());const message=checked(await db.from('messages').select('*').eq('id',done!.assistant_message_id).eq('user_id',owner).single());
    return {request_id:data.request_id,response:done!.response,message};
   }
   /* A re-run was already counted against the allowance when it first ran ('duplicate'). */const reserved=await reserveQuestion(owner,data.request_id,tier,mode);if(reserved==='limit'||(reserved==='duplicate'&&!rerun))throw new HttpError(429,reserved==='limit'?limitMessage((await usageFor(owner,tier,mode))):'Daily AI allowance reached');
   emit({type:'status',stage:'specs'});
   const t0=Date.now();const lookups=bike?(data.race?raceLookups(data.message):await planSpecLookups(bike,history,data.message)):[];const t1=Date.now();const extra=bike?supplementalLookups(data.message,bike):[];const claims=bike?(extra.length?mergeSearchResults([await searchBikeClaims(db,bike,lookups),await searchBikeClaims(db,bike,extra)]):await searchBikeClaims(db,bike,lookups)):[];const knowledge=bike?[...await bikeKnowledge(db,bike,data.message,lookups),...await comparisonKnowledge(db,bike,data.message)]:[];const compared=bike?await comparisonClaims(db,bike,data.message,lookups):[];const t2=Date.now();
   checked(await admin.from('ai_requests').update({claims_snapshot:[...claims,...compared.flatMap(c=>c.claims)]}).eq('request_id',data.request_id).eq('user_id',owner).eq('state','processing'));
   emit({type:'status',stage:'writing',published:claims.length});
   let sent=0;
   // what the rider tried and how it rode; a log that cannot be read never blocks the answer
   const setupHistory=bike?((await db.from('setup_logs').select('recorded_at,track,conditions,change_made,result,notes').eq('bike_id',bike.id).eq('user_id',owner).order('recorded_at',{ascending:false}).limit(8)).data??[]):[];
   const tracks=await trackContext(db,owner,[...(data.media?.track?[data.media.track]:[]),...(data.race?.track?[data.race.track]:[]),data.message,...history.filter(m=>m.role==='user').slice(-3).map(m=>m.content)],admin);
   // Race setup ahead of a race: the forecast for that track and date, when there is one.
   const race=data.race?{...data.race,...(data.race.date&&data.race.track?{forecast:await raceForecast(...raceTrackAt(tracks,data.race.track),data.race.date,new Date().toISOString().slice(0,10))}:{})}:null;
   const physics=await physicsFor(db,bike,[data.message,...history.filter(m=>m.role==='user').slice(-2).map(m=>m.content??'')],{tracks,raceTrack:data.race?.track??null,forecastHighF:race?.forecast&&race.forecast.available?race.forecast.high_f:null,raceMode:!!data.race});
   // Published jetting-chart rows behind the air numbers join the answer's evidence, so they can be cited as PUBLISHED.
   const physicsEvidence=(physics as {evidence?:typeof claims}|null)?.evidence;
   if(physicsEvidence?.length){for(const c of physicsEvidence)if(!claims.some(x=>x.id===c.id))claims.push(c);checked(await admin.from('ai_requests').update({claims_snapshot:[...claims,...compared.flatMap(c=>c.claims)]}).eq('request_id',data.request_id).eq('user_id',owner).eq('state','processing'));}
   const {response,raw}=await generateAnswer(bike,history,claims,data.message,lookups,draft=>{const size=draft.summary.length+draft.answer.length;if(size-sent<24)return;sent=size;emit({type:'draft',summary:draft.summary,answer:draft.answer});},setupHistory,knowledge,data.guided??null,data.voice===true,bike?await riderManualExcerpts(owner,bike.id,data.message,lookups):[],await (async()=>{const links=await photoLinks(photoIds,900);return photoIds.map(id=>links.get(id)?.url).filter((u):u is string=>!!u);})(),tracks,data.media??null,data.media&&bike?{history:await coachingHistory(db,owner,bike.id,data.request_id),before:data.media.kind==='clip'&&data.media.compare_to?await beforeClip(owner,data.media.compare_to):null}:null,await riderPreferences(db,owner),race,physics,({...await appContext(db,owner,bike,data.message,history,data.tz),photos:photoIds}),compared,await riderWearFor(admin,bike,[data.message,...history.filter(m=>m.role==='user').slice(-2).map(m=>m.content??'')]),null,await riderLearned(db,owner),history.length?null:await followUpFor(admin,owner,bike));
   // What the rider said about themself in this message is kept for next time. Best effort: it never costs them the answer.
   if(response.rider_notes?.length)await saveRiderNotes(admin,owner,response.rider_notes,'ask_bak',{request_id:data.request_id,bike_id:bike?.id??null}).then(()=>{},()=>{});
   emit({type:'status',stage:'checking'});
   checked(await admin.rpc('complete_ai_request',{p_user_id:owner,p_request_id:data.request_id,p_response:response,p_raw_output:{...raw,bakmx_plan_ms:t1-t0,bakmx_search_ms:t2-t1,bakmx_streamed:emit!==quiet}}));
   const gaps=bike?(response.data_gaps??[]).filter(g=>gapIsForBike(g,bike)):[];if(bike&&gaps.length){const scope=exactBikeScope(bike);/* Best effort: a logging failure must not cost the rider a saved answer. */await admin.from('data_gaps').insert(gaps.map(gap=>({request_id:data.request_id,user_id:owner,...scope,gap:gap.slice(0,300)}))).then(()=>{},()=>{});}
   const done=checked(await admin.from('ai_requests').select('assistant_message_id').eq('request_id',data.request_id).single());const message=checked(await db.from('messages').select('*').eq('id',done!.assistant_message_id).eq('user_id',owner).single());
   return {request_id:data.request_id,response,message};
  };
  const quiet:Emit=()=>{};
  const fail=async(e:unknown)=>{const result=await admin.from('ai_requests').update({state:'failed',error_code:e instanceof HttpError?String(e.status)+((e as HttpError&{detail?:string}).detail?' '+(e as HttpError&{detail?:string}).detail:''):'provider_failure',completed_at:new Date().toISOString()}).eq('request_id',data.request_id).eq('user_id',owner).eq('state','processing');if(result.error)throw new HttpError(503,'Request state could not be saved; check history before resubmitting');};
  if((req.headers.get('Accept')||'').includes('application/x-ndjson')){
   // Live reply: one JSON object per line. The work continues to completion even if the rider's connection drops, so the saved answer is there when they return.
   const encoder=new TextEncoder();
   const body=new ReadableStream<Uint8Array>({start(controller){
    let open=true;const emit:Emit=event=>{if(!open)return;try{controller.enqueue(encoder.encode(JSON.stringify(event)+'\n'));}catch{open=false;}};
    void (async()=>{
     try{emit({type:'done',...await run(emit)});}
     catch(e){let message=e instanceof HttpError?e.message:'Service temporarily unavailable',status=e instanceof HttpError?e.status:503;try{await fail(e);}catch(saveError){if(saveError instanceof HttpError){message=saveError.message;status=saveError.status;}}emit({type:'error',status,error:message});}
     finally{if(open)try{controller.close();}catch{/* already closed */}}
    })();
   },cancel(){/* keep working; see above */}});
   return new Response(body,{status:200,headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store, no-transform','X-Accel-Buffering':'no','X-Content-Type-Options':'nosniff'}});
  }
  try{return json(await run(quiet));}
  catch(e){await fail(e);throw e;}
 }
 if(path==='/api/receipts'&&method==='POST'){const data=await readJson(req);const id=uuid.parse(data?.request_id??data?.message_id);const rows=checked(await adminDb().from('ai_requests').update({received_at:new Date().toISOString()}).eq(data?.request_id?'request_id':'assistant_message_id',id).eq('user_id',owner).eq('state','complete').select('request_id'));if(!rows?.length)throw new HttpError(404,'Completed request not found');return json({received:true});}
 if(path==='/api/account/export'&&method==='GET'){const tables=['bikes','service_events','conversations','messages','subscriptions','mobile_entitlements','setup_logs','track_reports','track_checkins','track_presence','ride_shares','safety_contacts','tuning_notes','rides','fuel_profiles','posts','post_comments','events','feedback','rider_preferences','rider_insights','notification_preferences','notifications','push_devices'] as const;const entries=await Promise.all(tables.map(async t=>{const primaryKey=t==='subscriptions'||t==='mobile_entitlements'||t==='rider_preferences'||t==='notification_preferences'?'user_id':'id';return [t,await collectPages((from,to)=>db.from(t).select((EXPORT_COLUMNS[t]??'*') as '*',{count:'exact'}).eq('user_id',owner).order(primaryKey,{ascending:true}).range(from,to),{label:t,key:r=>r[primaryKey]})];}));const requests=await collectPages((from,to)=>adminDb().from('ai_requests').select('request_id,conversation_id,input,state,response,bike_snapshot,claims_snapshot,model,prompt_version,error_code,received_at,created_at,completed_at',{count:'exact'}).eq('user_id',owner).order('request_id',{ascending:true}).range(from,to),{label:'Request history',key:r=>r.request_id});if(Buffer.byteLength(JSON.stringify({entries,requests}),'utf8')>60000000)throw new HttpError(413,'Account export exceeds the download size limit. Contact support for a complete export.');return json({exported_at:new Date().toISOString(),user:{id:owner,email:user.email},...Object.fromEntries(entries),requests});}
 if(path==='/api/auth/apple/exchange'&&method==='POST')return json(await exchangeAppleCode(owner,await readJson(req)));
 if(path==='/api/account'&&method==='DELETE'){const data=await readJson(req);if(data?.confirmation!=='DELETE')throw new HttpError(400,'Confirm deletion by sending DELETE');await prepareAccountDeletion(owner);await revokeAppleSignIn(owner);const admin=adminDb();{for(let off=0;;off+=100){const files=await admin.storage.from('rider-manuals').list(owner,{limit:100,offset:off});const names=files.data?.map(f=>`${owner}/${f.name}`)??[];if(names.length)await admin.storage.from('rider-manuals').remove(names);if(names.length<100)break;}}{const photos=(await admin.from('rider_photos').select('storage_path').eq('user_id',owner).limit(5000)).data as {storage_path:string}[]|null;for(let i=0;i<(photos?.length??0);i+=500)await admin.storage.from(PHOTO_BUCKET).remove(photos!.slice(i,i+500).map(p=>p.storage_path));}{const clips=(await admin.from('rider_videos').select('storage_path').eq('user_id',owner).limit(5000)).data as {storage_path:string}[]|null;for(let i=0;i<(clips?.length??0);i+=500)await admin.storage.from('rider-videos').remove(clips!.slice(i,i+500).map(p=>p.storage_path));}const signout=await admin.auth.admin.signOut(token,'global');if(signout.error)throw new HttpError(503,'Could not revoke sessions');const deleted=await admin.auth.admin.deleteUser(owner);if(deleted.error)throw new HttpError(503,'Could not delete account. Contact support before signing up again.');return json({deleted:true});}
 {const invite=await handleInvites(req,path,method,user);if(invite)return json(invite);}
 {const voice=await handleVoice(req,path,method,user);if(voice)return json(voice);}
 {const surface=await handleRiderSurfaces(req,url,path,method,db,owner);if(surface)return surface;}
 {const reports=await handleTrackReports(req,url,path,method,db,owner);if(reports)return reports;}
 {const checkins=await handleTrackCheckins(req,url,path,method,db,owner);if(checkins)return checkins;}
 {const places=await handleWhereToRide(url,path,method,db,req,owner);if(places)return places;}
 {const history=await handleTrackHistory(url,path,method,db,owner);if(history)return history;}
 {const share=await handleRideShares(req,path,method,db,owner);if(share)return share;}
 // Ride time into the Garage: adds a day's time on track to the bike's engine hours (from logged sessions). Bounded so a slip
 // can't add a week; the rider's own row only.
 if(path==='/api/bike-hours'&&method==='POST'){
  const {bike_id,add_hours}=z.object({bike_id:uuid,add_hours:z.number().gt(0).max(12)}).strict().parse(await readJson(req,500));
  const bike=checked(await db.from('bikes').select('id,engine_hours').eq('id',bike_id).eq('user_id',owner).maybeSingle()) as {id:string;engine_hours:number|null}|null;
  if(!bike)throw new HttpError(404,'Bike not found');
  const next=Math.round(((Number(bike.engine_hours)||0)+add_hours)*10)/10;
  const row=checked(await db.from('bikes').update({engine_hours:next,updated_at:new Date().toISOString()}).eq('id',bike_id).eq('user_id',owner).select().maybeSingle());
  if(!row)throw new HttpError(404,'Bike not found');
  return json(row);
 }
 {const notes=await handleTuningNotes(req,url,path,method,db,owner);if(notes)return notes;}
 {const fuel=await handleFuelProfiles(req,url,path,method,db,owner);if(fuel)return fuel;}
 {const moderation=await handleModeration(req,path,method,owner);if(moderation)return moderation;}
 {const notifications=await handleNotifications(req,path,method,url,owner,db);if(notifications)return notifications;}
 if(path==='/api/admin/requests'&&method==='GET'){const admin=adminDb();const member=checked(await admin.from('admin_memberships').select('user_id').eq('user_id',owner).maybeSingle());if(!member)throw new HttpError(403,'Administrator access required');checked(await admin.from('admin_access_log').insert({user_id:owner,action:'read_response_mirror'}));const requests=checked(await admin.from('ai_requests').select('*').order('created_at',{ascending:false}).limit(100));return json({requests});}
 return json({error:'Not found'},404);
}
