import {findTrack,stampWeather} from './track-history.ts';
import {SKILL_LEVELS,BIKE_SIZES,DISCIPLINES} from '../shared/crew.ts';
import type {SupabaseClient} from '@supabase/supabase-js';
import {photoLinks,pick,photoIds,requireOwnPhotos} from './rider-photos.ts';
import {videoLinks,requireOwnVideo} from './rider-videos.ts';
import {editedPhotos} from './photo-edits.ts';
import {z} from 'zod';
import {cleanNotes,resultNote,INSIGHT_AREAS,INSIGHT_KINDS,MAX_KEPT,MAX_NOTE} from '../shared/rider-learning.ts';
import {saveRiderNotes} from './rider-learning.ts';
import {adminDb,checked} from './database.ts';
import {readInstalled,systemLabel,partLabel} from '../shared/installed-parts.ts';
import {canonBrand,cleanName} from '../shared/parts-picker.ts';
import {collectPages} from './pagination.ts';
import {HttpError,readJson,uuid} from './validation.ts';
import {termPatterns,partNumberKey,storeLinks,findAftermarket,positionOf,isPartSystem,factorySystemPatterns,browseSystem,shopSystem,partsOverview,type FoundPart,type ShopSort} from '../shared/parts-hunter.ts';
import {decodeFamily,familyOf,type CatalogPart} from '../shared/parts-picker.ts';
import {withCatalog,partnerSource} from './store-catalog.ts';
import {NEAR_RADII,NEAR_DEFAULT,roundArea} from '../shared/rider-types.ts';
import {loadFamily,chatPartCards} from './part-options.ts';
import {objectionable} from './content-rules.ts';
import {exactBikeScope} from '../shared/bike-identity.ts';
import {trackDirectory} from './tracks.ts';
import {buildServicePlan} from '../shared/service-plan.ts';
import {inBackground,notifyDirectMessage,notifyComment,notifyFollow} from './notifications.ts';
import type {Bike} from '../shared/types.ts';

/** Profile, community, events, messages, moderation, feedback, setup log and parts catalog.
 * Every query runs with the rider's own token, so row-level security is the authority;
 * the owner predicates here are a second check, not the only one. Paths are flat so the
 * same routes work behind the single serverless entry point. */

const text=(max:number)=>z.string().trim().min(1).max(max);
const savedPartSchema=z.object({bike_id:uuid,kind:z.enum(['factory','aftermarket']),brand:z.string().trim().max(80).default(''),name:text(200),part_number:z.string().trim().max(60).default('')}).strict();
const optionalText=(max:number)=>z.string().trim().max(max).default('');
export const POST_CATEGORIES=['build','setup_question','ride_plan','general'] as const;
export const EVENT_TYPES=['ride_day','race','practice','clinic','meetup'] as const;
export const profileSchema=z.object({handle:z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/,'Use 3–24 lowercase letters, numbers or underscores'),display_name:optionalText(60),bio:optionalText(500),avatar_photo_id:z.string().uuid().nullable().optional(),location:optionalText(80),riding_class:optionalText(60),race_number:z.string().trim().regex(/^([0-9]{1,3})?$/,'Race number is 1 to 3 digits').optional(),accept_rules:z.literal(true).optional()}).strict();
export const preferencesSchema=z.object({units:z.enum(['us','metric']),answer_length:z.enum(['quick','full']),tone:z.enum(['straight','encouraging'])}).strict();
export const RACE_PHASES=['week','night','track','motos','after'] as const;
export const raceChecklistSchema=z.object({items:z.array(z.object({id:z.string().trim().min(1).max(64),label:z.string().trim().min(1).max(80),phase:z.enum(RACE_PHASES),custom:z.boolean().optional()}).strict()).max(200).nullable()}).strict();
export const DEFAULT_PREFERENCES={units:'us',answer_length:'full',tone:'straight'} as const;
export const postSchema=z.object({category:z.enum(POST_CATEGORIES),body:text(4000),bike_label:optionalText(120),photo_ids:photoIds(4),video_id:z.string().uuid().nullable().default(null)}).strict();
export const commentSchema=z.object({post_id:uuid,body:text(2000)}).strict();
const instant=z.string().refine(v=>Number.isFinite(Date.parse(v)),{message:'Use a valid date and time'}).transform(v=>new Date(v).toISOString());
export const eventSchema=z.object({title:text(120),event_type:z.enum(EVENT_TYPES),starts_at:instant,ends_at:instant.nullable().default(null),location_name:text(160),description:optionalText(4000),skill_level:z.enum(SKILL_LEVELS).default('any'),bike_size:z.enum(BIKE_SIZES).default('any'),discipline:z.enum(DISCIPLINES).default('any')}).strict().refine(v=>!v.ends_at||v.ends_at>=v.starts_at,{message:'An event cannot end before it starts'});
export const rsvpSchema=z.object({event_id:uuid,status:z.enum(['going','interested']),public:z.boolean().optional()}).strict();
export const messageSchema=z.object({recipient_id:uuid,body:text(4000)}).strict();
export const garageSharingSchema=z.object({bike_id:uuid,show_on_profile:z.boolean(),build_sheet_public:z.boolean().default(false),photo_ids:z.array(z.string().uuid()).max(8).default([])}).strict();
export const reportSchema=z.object({target_type:z.enum(['post','comment','event','message','profile','track_report']),target_id:uuid,reason:text(1000)}).strict();
export const feedbackSchema=z.object({category:z.enum(['bug','answer_quality','missing_data','idea','other']),body:text(4000),context:z.record(z.unknown()).default({})}).strict().refine(v=>JSON.stringify(v.context).length<=4000,{message:'Feedback context is too large'});
const hours=z.number().finite().min(0).max(100000).nullable().default(null);
export const setupLogSchema=z.object({bike_id:uuid,recorded_at:instant,track:optionalText(120),conditions:optionalText(200),engine_hours:hours,settings:z.record(z.union([z.string().max(200),z.number().finite(),z.null()])).default({}),change_made:optionalText(1000),result:z.enum(['better','worse','no_change','not_tested']).default('not_tested'),notes:optionalText(4000)}).strict().refine(v=>Object.keys(v.settings).length<=60,{message:'Too many settings in one entry'});

type Db=SupabaseClient;
type Row=Record<string,any>;
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const PAGE=30;
const none=Promise.resolve({data:[] as Row[],error:null});

/** Adds avatar_url (a short-lived signed link) in place of the stored photo id. */
async function withAvatars<T extends Row>(rows:T[]):Promise<T[]>{
 const links=await photoLinks(rows.map(r=>r.avatar_photo_id).filter(Boolean));
 return rows.map(({avatar_photo_id,...r})=>({...r,avatar_url:avatar_photo_id?links.get(avatar_photo_id)?.url??'':''}) as unknown as T);
}
async function profilesFor(db:Db,ids:string[]):Promise<Map<string,Row>>{
 const unique=[...new Set(ids)];if(!unique.length)return new Map();
 const rows=checked(await db.from('profiles').select('user_id,handle,display_name,location,riding_class,race_number,avatar_photo_id').in('user_id',unique)) as Row[]|null;
 return new Map((await withAvatars(rows??[])).map(r=>[r.user_id,r]));
}
async function requireProfile(db:Db,owner:string){
 const profile=checked(await db.from('profiles').select('user_id').eq('user_id',owner).maybeSingle());
 if(!profile)throw new HttpError(409,'Set up your rider profile before posting or messaging.');
}
const author=(profiles:Map<string,Row>,id:string)=>profiles.get(id)??{user_id:id,handle:'rider',display_name:'',location:'',riding_class:'',race_number:'',avatar_url:''};
/** First-pass screen on rider-written text; reports and blocks handle the rest. */
function screen(...texts:(string|null|undefined)[]){if(texts.some(t=>t&&objectionable(t)))throw new HttpError(422,'That wording isn’t allowed here. Edit it and try again.');}
function saveFailed(error:{code?:string}|null,conflict:string):never{
 if(error?.code==='23505'&&conflict)throw new HttpError(409,conflict);
 if(error?.code==='42501')throw new HttpError(403,'This action is not available for that rider or item.');
 throw new HttpError(503,'Could not save. Nothing was changed.');
}

const bikeLabel=(b:Row)=>[b.model_year,b.manufacturer,b.model].filter(Boolean).join(' ')+(b.nickname?` “${b.nickname}”`:'');
/** The bikes a rider shows on their profile, with their chosen photos and whether the build sheet is public. */
async function publicGarage(db:Db,rider:string,viewer:string){
 const {data,error}=await db.rpc('profile_garage',{p_user:rider});if(error||!Array.isArray(data))return [];
 const bikes=data as Row[];if(!bikes.length)return [];
 const links=await photoLinks(bikes.flatMap(b=>b.public_photo_ids??[]));
 return bikes.map(b=>({id:b.id,label:bikeLabel(b),manufacturer:b.manufacturer,model:b.model,model_year:b.model_year,nickname:b.nickname??'',photos:pick(links,b.public_photo_ids??[]),sheet:rider===viewer?'mine':b.build_sheet_public?'public':'private'}));
}

/** A setup change the rider rated better or worse is something BAK should remember about what they like. Best effort. */
async function learnFromResult(owner:string,result:string,what:string|null|undefined,bikeId:string){
 const note=resultNote(result,what??'');if(!note)return;
 const kept=cleanNotes([note],1);if(kept.length)await saveRiderNotes(adminDb(),owner,kept,'rider',{bike_id:bikeId}).then(()=>{},()=>{});
}
/** Near me. The distances a rider can pick, and what happens when they have not set an area. */
const NO_AREA='Set your riding area to see riders and posts near you.';
const nearMiles=(v:string|null)=>{const n=Number(v);return (NEAR_RADII as readonly number[]).includes(n)?n:null;};
const hasArea=async(db:Db,owner:string)=>!!(checked(await db.from('rider_areas').select('user_id').eq('user_id',owner).maybeSingle()));
export async function handleRiderSurfaces(req:Request,url:URL,path:string,method:string,db:Db,owner:string):Promise<Response|null>{
 const q=(name:string)=>url.searchParams.get(name);
 const id=(name:string)=>uuid.parse(q(name));

 // ---- Profile
 if(path==='/api/profile'){
  if(method==='GET'){const row=checked(await db.from('profiles').select('*').eq('user_id',owner).maybeSingle()) as Row|null;return json(row?(await withAvatars([row]))[0]:null);}
  if(method==='PUT'){
   const {accept_rules,...data}=profileSchema.parse(await readJson(req));if(data.avatar_photo_id)await requireOwnPhotos(owner,[data.avatar_photo_id],'avatar');screen(data.handle,data.display_name,data.bio,data.location,data.riding_class);
   const existing=checked(await db.from('profiles').select('user_id').eq('user_id',owner).maybeSingle());
   const result=existing
    ?await db.from('profiles').update({...data,updated_at:new Date().toISOString()}).eq('user_id',owner).select().single()
    :accept_rules===true?await db.from('profiles').insert({...data,user_id:owner,accepted_rules_at:new Date().toISOString()}).select().single():(()=>{throw new HttpError(400,'Accept the community rules to create your profile.');})();
   if(result.error)saveFailed(result.error,'That handle is taken. Choose another.');
   return json((await withAvatars([result.data as Row]))[0]);
  }
 }
 // ---- A tap on a store button, counted with no rider identity: which store, from where, for which part
 if(path==='/api/store-taps'&&method==='POST'){
  const t=z.object({store:z.string().trim().min(1).max(60),source:z.enum(['web','ios','android']),paying:z.boolean().optional(),kind:z.enum(['factory','aftermarket','']).optional(),brand:z.string().trim().max(80).optional(),part_number:z.string().trim().max(80).optional()}).strict().parse(await readJson(req));
  await adminDb().from('store_taps').insert({store:t.store,source:t.source,paying:t.paying===true,kind:t.kind??'',brand:t.brand??'',part_number:t.part_number??''}).then(()=>{},()=>{});
  return json({ok:true});
 }
 // ---- Find riders, and following
 if(path==='/api/riders'&&method==='GET'){
  const near=nearMiles(q('near'));
  if(near&&!(await hasArea(db,owner)))throw new HttpError(409,NO_AREA);
  const {data,error}=await db.rpc('find_riders_near',{p_q:(q('q')??'').trim().slice(0,60),p_make:(q('make')??'').trim().slice(0,30),p_following:q('following')==='1',p_near_miles:near,p_limit:40});
  if(error)throw new HttpError(500,'Rider search is not available right now. Try again.');
  return json(await withAvatars(((data??[]) as Row[]).map(r=>({...r,followers:Number(r.followers)||0,following:r.following===true,miles:typeof r.miles==='number'?r.miles:null}))));
 }
 // ---- Riding area, for Near me. The phone's position is rounded here and only the rounded spot is kept.
 // GET with ?id= is a Where to Ride place page (server/where-to-ride.ts), an older address that shares this path: leave it alone.
 if(path==='/api/riding-area'&&!(method==='GET'&&url.searchParams.get('id'))){
  if(method==='GET')return json({set:await hasArea(db,owner),radii:NEAR_RADII,default_miles:NEAR_DEFAULT});
  if(method==='PUT'){
   const at=z.object({lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180)}).strict().parse(await readJson(req));
   checked(await db.from('rider_areas').upsert({user_id:owner,...roundArea(at.lat,at.lng),updated_at:new Date().toISOString()}));
   return json({set:true});
  }
  if(method==='DELETE'){checked(await db.from('rider_areas').delete().eq('user_id',owner));return json({set:false});}
 }
 if(path==='/api/follows'&&(method==='PUT'||method==='DELETE')){
  const rider=id('user_id');
  if(method==='PUT'){
   if(rider===owner)throw new HttpError(400,'You cannot follow yourself.');
   const result=await db.from('follows').insert({follower_id:owner,followed_id:rider});
   if(result.error&&result.error.code!=='23505')saveFailed(result.error,'');
   if(!result.error)inBackground(()=>notifyFollow(owner,rider));
   return json({following:true});
  }
  checked(await db.from('follows').delete().eq('follower_id',owner).eq('followed_id',rider));
  return json({following:false});
 }
 if(path==='/api/profiles'&&method==='GET'){
  const rider=id('id');
  const found=checked(await db.from('profiles').select('user_id,handle,display_name,bio,location,riding_class,race_number,created_at,avatar_photo_id').eq('user_id',rider).maybeSingle()) as Row|null;const profile=found?(await withAvatars([found]))[0]:null;
  if(!profile)throw new HttpError(404,'Rider not found');
  const posts=(checked(await db.from('posts').select('id,category,body,bike_label,created_at,photo_ids,video_id').eq('user_id',rider).is('removed_at',null).order('created_at',{ascending:false}).limit(20))??[]) as Row[];
  const [plinks,vlinks,edited]=await Promise.all([photoLinks(posts.flatMap(p=>p.photo_ids??[])),videoLinks(posts.map(p=>p.video_id??'').filter(Boolean)),editedPhotos(posts.flatMap(p=>p.photo_ids??[]))]);
  const state=((await db.rpc('follow_state',{p_user:rider})).data as Row[]|null)?.[0];
  return json({profile,posts:posts.map(({photo_ids,video_id,...p})=>({...p,photos:pick(plinks,photo_ids).map(ph=>edited.has(ph.id)?{...ph,edited:true}:ph),video:video_id?vlinks.get(video_id)??null:null})),bikes:await publicGarage(db,rider,owner),mine:rider===owner,followers:Number(state?.followers)||0,following_count:Number(state?.following)||0,following:state?.i_follow===true});
 }

 // ---- Service plan: the maker's own schedule for this exact bike, as reminder suggestions
 if(path==='/api/service-plan'&&method==='GET'){
  const bike=checked(await db.from('bikes').select('*').eq('id',id('bike_id')).eq('user_id',owner).maybeSingle()) as Bike|null;if(!bike)throw new HttpError(404,'Bike not found');
  const rows=checked(await db.from('claims').select('id,statement').match({...exactBikeScope(bike),status:'VERIFIED',domain:'maintenance'}).limit(400)) as {id:string;statement:string}[];
  return json({items:buildServicePlan(rows),source:rows.length?'manufacturer schedule':null});
 }
 // ---- Tracks BAK knows (race-day picker)
 if(path==='/api/tracks'&&method==='GET')return json(await trackDirectory(db as never));

 // ---- Preferences: how BAK answers (units, length, tone)
 if(path==='/api/preferences'){
  if(method==='GET'){const row=checked(await db.from('rider_preferences').select('units,answer_length,tone').eq('user_id',owner).maybeSingle()) as Row|null;return json(row??DEFAULT_PREFERENCES);}
  if(method==='PUT'){const data=preferencesSchema.parse(await readJson(req));const result=await db.from('rider_preferences').upsert({...data,user_id:owner,updated_at:new Date().toISOString()},{onConflict:'user_id'}).select('units,answer_length,tone').single();if(result.error)saveFailed(result.error,'');return json(result.data);}
 }

 // ---- Race prep checklist: the rider's own list (null = BAK's list for their riding)
 if(path==='/api/race-checklist'){
  if(method==='GET'){const row=checked(await db.from('rider_preferences').select('race_checklist').eq('user_id',owner).maybeSingle()) as Row|null;return json({items:row?.race_checklist??null});}
  if(method==='PUT'){const data=raceChecklistSchema.parse(await readJson(req));screen(...(data.items??[]).filter(i=>i.custom).map(i=>i.label));
   const result=await db.from('rider_preferences').upsert({user_id:owner,race_checklist:data.items,updated_at:new Date().toISOString()},{onConflict:'user_id'}).select('race_checklist').single();
   if(result.error)saveFailed(result.error,'');return json({items:result.data.race_checklist??null});}
 }

 // ---- Community
 if(path==='/api/posts'){
  if(method==='GET'){
   let query=db.from('posts').select('id,user_id,category,body,bike_label,created_at,photo_ids,video_id').is('removed_at',null).order('created_at',{ascending:false}).limit(PAGE);
   const category=q('category');if(category)query=query.eq('category',z.enum(POST_CATEGORIES).parse(category));
   const before=q('before');if(before)query=query.lt('created_at',instant.parse(before));
   const near=nearMiles(q('near'));
   if(near){
    if(!(await hasArea(db,owner)))throw new HttpError(409,NO_AREA);
    const {data}=await db.rpc('riders_within',{p_miles:near});
    const close=((data??[]) as Row[]).map(r=>r.user_id);
    if(!close.length)return json([]);
    query=query.in('user_id',close);
   }
   if(q('scope')==='following'){
    const mine=((checked(await db.from('follows').select('followed_id').eq('follower_id',owner).limit(2000))??[]) as Row[]).map(r=>r.followed_id);
    if(!mine.length)return json([]);
    query=query.in('user_id',mine);
   }
   const posts=(checked(await query)??[]) as Row[];
   const ids=posts.map(p=>p.id);
   const [profiles,likes,comments]=await Promise.all([
    profilesFor(db,posts.map(p=>p.user_id)),
    ids.length?db.from('post_likes').select('post_id,user_id').in('post_id',ids).limit(5000):none,
    ids.length?db.from('post_comments').select('post_id').in('post_id',ids).is('removed_at',null).limit(5000):none]);
   const likeRows=(checked(likes)??[]) as Row[],commentRows=(checked(comments)??[]) as Row[];
   const [plinks,vlinks,edited]=await Promise.all([photoLinks(posts.flatMap(p=>p.photo_ids??[])),videoLinks(posts.map(p=>p.video_id??'').filter(Boolean)),editedPhotos(posts.flatMap(p=>p.photo_ids??[]))]);
   return json(posts.map(({photo_ids,video_id,...p})=>({...p,photos:pick(plinks,photo_ids).map(ph=>edited.has(ph.id)?{...ph,edited:true}:ph),video:video_id?vlinks.get(video_id)??null:null,author:author(profiles,p.user_id),mine:p.user_id===owner,like_count:likeRows.filter(l=>l.post_id===p.id).length,liked:likeRows.some(l=>l.post_id===p.id&&l.user_id===owner),comment_count:commentRows.filter(c=>c.post_id===p.id).length})));
  }
  if(method==='POST'){
   const data=postSchema.parse(await readJson(req));screen(data.body);await requireProfile(db,owner);await requireOwnPhotos(owner,data.photo_ids,['post','chat']);await requireOwnVideo(owner,data.video_id);
   const result=await db.from('posts').insert({...data,user_id:owner}).select('id,user_id,category,body,bike_label,created_at').single();
   if(result.error)saveFailed(result.error,'This post already exists.');
   return json(result.data,201);
  }
  if(method==='DELETE'){
   const rows=checked(await db.from('posts').delete().eq('id',id('id')).eq('user_id',owner).select('id'));
   if(!rows?.length)throw new HttpError(404,'Post not found');return json({deleted:true});
  }
 }
 if(path==='/api/comments'){
  if(method==='GET'){
   const comments=(checked(await db.from('post_comments').select('id,post_id,user_id,body,created_at').eq('post_id',id('post_id')).is('removed_at',null).order('created_at',{ascending:true}).limit(200))??[]) as Row[];
   const [profiles,likes]=await Promise.all([profilesFor(db,comments.map(c=>c.user_id)),comments.length?db.from('comment_likes').select('comment_id,user_id').in('comment_id',comments.map(c=>c.id)).limit(5000):none]);
   const likeRows=(checked(likes)??[]) as Row[];
   return json(comments.map(c=>({...c,author:author(profiles,c.user_id),mine:c.user_id===owner,like_count:likeRows.filter(l=>l.comment_id===c.id).length,liked:likeRows.some(l=>l.comment_id===c.id&&l.user_id===owner)})));
  }
  if(method==='POST'){
   const data=commentSchema.parse(await readJson(req));screen(data.body);await requireProfile(db,owner);
   const result=await db.from('post_comments').insert({...data,user_id:owner}).select('id,post_id,user_id,body,created_at').single();
   if(result.error)saveFailed(result.error,'This comment already exists.');
   // The post's owner hears about it (unless it is their own comment, they turned replies off, or either blocked the other).
   const saved=result.data as Row;inBackground(()=>notifyComment(owner,{id:saved.id,post_id:saved.post_id,body:saved.body}));
   return json(result.data,201);
  }
  if(method==='DELETE'){
   const rows=checked(await db.from('post_comments').delete().eq('id',id('id')).eq('user_id',owner).select('id'));
   if(!rows?.length)throw new HttpError(404,'Comment not found');return json({deleted:true});
  }
 }
 // Who liked a post or a comment: riders hidden by a block are left out, as everywhere else.
 if((path==='/api/likes'||path==='/api/comment-likes')&&method==='GET'){
  const [table,col]=path==='/api/likes'?['post_likes','post_id']:['comment_likes','comment_id'];
  const rows=(checked(await db.from(table).select('user_id,created_at').eq(col,id(col)).order('created_at',{ascending:false}).limit(500))??[]) as Row[];
  const profiles=await profilesFor(db,rows.map(r=>r.user_id));
  return json(rows.filter(r=>profiles.has(r.user_id)).map(r=>({...author(profiles,r.user_id),me:r.user_id===owner})));
 }
 if(path==='/api/comment-likes'){
  const comment=id('comment_id');
  if(method==='PUT'){
   const result=await db.from('comment_likes').insert({comment_id:comment,user_id:owner});
   if(result.error&&result.error.code!=='23505')saveFailed(result.error,'');
   return json({liked:true});
  }
  if(method==='DELETE'){checked(await db.from('comment_likes').delete().eq('comment_id',comment).eq('user_id',owner));return json({liked:false});}
 }
 if(path==='/api/likes'){
  const post=id('post_id');
  if(method==='PUT'){
   const result=await db.from('post_likes').insert({post_id:post,user_id:owner});
   if(result.error&&result.error.code!=='23505')saveFailed(result.error,'');
   return json({liked:true});
  }
  if(method==='DELETE'){checked(await db.from('post_likes').delete().eq('post_id',post).eq('user_id',owner));return json({liked:false});}
 }

 // ---- Events
 if(path==='/api/track-presence'){
  // "Riding here today": opt-in, one row per rider, track and (the rider's own) day. Row-level security shows other riders'
  // rows for today and yesterday only, never anyone blocked either way; the server adds their public profile.
  const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>Math.abs(Date.parse(d+'T12:00:00Z')-Date.now())<2*864e5,{message:'Use today’s date'}).parse(q('day'));
  const track=z.string().trim().min(1).max(120).parse(method==='POST'?((await readJson(req,500)) as {track_id?:string})?.track_id:q('track_id'));
  if(method==='POST'){
   await requireProfile(db,owner);
   const listed=checked(await db.from('tracks').select('id').eq('id',track).eq('listed',true).eq('review_status','APPROVED').maybeSingle());
   if(!listed)throw new HttpError(404,'Pick one of BAK’s tracks.');
   const r=await db.from('track_presence').upsert({user_id:owner,track_id:track,day},{onConflict:'user_id,track_id,day',ignoreDuplicates:true});
   if(r.error)throw new HttpError(r.error.code==='42501'?403:503,'Could not save. Nothing was changed.');
  }
  if(method==='DELETE')checked(await db.from('track_presence').delete().eq('user_id',owner).eq('track_id',track).eq('day',day));
  if(!['GET','POST','DELETE'].includes(method))return null;
  const rows=(checked(await db.from('track_presence').select('user_id,created_at').eq('track_id',track).eq('day',day).order('created_at',{ascending:true}).limit(200))??[]) as Row[];
  const profiles=await profilesFor(db,rows.map(r=>r.user_id));
  const riders=rows.filter(r=>profiles.has(r.user_id)).map(r=>({...author(profiles,r.user_id),me:r.user_id===owner}));
  return json({count:riders.length,me:riders.some(r=>r.me),riders});
 }
 if(path==='/api/events'){
  if(method==='GET'){
   const past=q('scope')==='past',now=new Date(Date.now()-6*3600_000).toISOString();
   let query=db.from('events').select('id,user_id,title,event_type,starts_at,ends_at,location_name,description,created_at,canceled_at,skill_level,bike_size,discipline').is('removed_at',null).limit(60);
   query=past?query.lt('starts_at',now).order('starts_at',{ascending:false}):query.gte('starts_at',now).order('starts_at',{ascending:true});
   const type=q('type');if(type)query=query.eq('event_type',z.enum(EVENT_TYPES).parse(type));
   // Crew filters: an event for 'any' fits every filter.
   const skill=q('skill'),bike=q('bike'),disc=q('discipline');
   if(skill&&skill!=='any')query=query.in('skill_level',[z.enum(SKILL_LEVELS).parse(skill),'any']);
   if(bike&&bike!=='any')query=query.in('bike_size',[z.enum(BIKE_SIZES).parse(bike),'any']);
   if(disc&&disc!=='any')query=query.in('discipline',[z.enum(DISCIPLINES).parse(disc),'any']);
   const events=(checked(await query)??[]) as Row[],ids=events.map(e=>e.id);
   // Totals count every RSVP (a definer function returns numbers only); the rows readable here are the rider's own and
   // the ones riders chose to make public, which is who the going list shows.
   const [counts,rsvps]=await Promise.all([ids.length?db.rpc('event_rsvp_counts',{p_event_ids:ids}):none,ids.length?db.from('event_rsvps').select('event_id,user_id,status,public,created_at').in('event_id',ids).order('created_at',{ascending:true}).limit(5000):none]);
   const countRows=(checked(counts)??[]) as Row[],rows=(checked(rsvps)??[]) as Row[];
   const goingPublic=rows.filter(r=>r.status==='going'&&r.public);
   const profiles=await profilesFor(db,[...events.map(e=>e.user_id),...goingPublic.map(r=>r.user_id)]);
   return json(events.map(e=>{const c=countRows.find(r=>r.event_id===e.id),mine=rows.find(r=>r.event_id===e.id&&r.user_id===owner);
    return {...e,host:author(profiles,e.user_id),mine:e.user_id===owner,going_count:Number(c?.going??0),interested_count:Number(c?.interested??0),my_rsvp:mine?.status??null,my_rsvp_public:!!mine?.public,
     going_riders:goingPublic.filter(r=>r.event_id===e.id&&profiles.has(r.user_id)).slice(0,50).map(r=>({...author(profiles,r.user_id),me:r.user_id===owner}))};}));
  }
  if(method==='POST'){
   const data=eventSchema.parse(await readJson(req));screen(data.title,data.description,data.location_name);await requireProfile(db,owner);
   const result=await db.from('events').insert({...data,user_id:owner}).select().single();
   if(result.error)saveFailed(result.error,'This event already exists.');
   return json(result.data,201);
  }
  if(method==='PATCH'){
   const body=await readJson(req),event=id('id');
   const change=body?.canceled===true?{canceled_at:new Date().toISOString()}:body?.canceled===false?{canceled_at:null}:eventSchema.parse(body);
   const row=checked(await db.from('events').update(change).eq('id',event).eq('user_id',owner).select().maybeSingle());
   if(!row)throw new HttpError(404,'Event not found');return json(row);
  }
  if(method==='DELETE'){
   const rows=checked(await db.from('events').delete().eq('id',id('id')).eq('user_id',owner).select('id'));
   if(!rows?.length)throw new HttpError(404,'Event not found');return json({deleted:true});
  }
 }
 if(path==='/api/rsvps'){
  if(method==='PUT'){
   const data=rsvpSchema.parse(await readJson(req));
   const existing=checked(await db.from('event_rsvps').select('event_id,public').eq('event_id',data.event_id).eq('user_id',owner).maybeSingle()) as Row|null;
   // Public only when the rider chose it; changing going/interested keeps their earlier choice.
   const pub=data.public??existing?.public??false;
   const result=existing?await db.from('event_rsvps').update({status:data.status,public:pub}).eq('event_id',data.event_id).eq('user_id',owner):await db.from('event_rsvps').insert({event_id:data.event_id,status:data.status,public:pub,user_id:owner});
   if(result.error)saveFailed(result.error,'');
   return json({status:data.status,public:pub});
  }
  if(method==='DELETE'){checked(await db.from('event_rsvps').delete().eq('event_id',id('event_id')).eq('user_id',owner));return json({status:null});}
 }

 // ---- Messages
 if(path==='/api/threads'&&method==='GET'){
  const rows=(checked(await db.from('direct_messages').select('id,sender_id,recipient_id,body,created_at,read_at').or(`sender_id.eq.${owner},recipient_id.eq.${owner}`).order('created_at',{ascending:false}).limit(500))??[]) as Row[];
  const threads=new Map<string,{with:string;last:Row;unread:number}>();
  for(const m of rows){const other=m.sender_id===owner?m.recipient_id:m.sender_id;const t=threads.get(other)??{with:other,last:m,unread:0};if(m.recipient_id===owner&&!m.read_at)t.unread++;threads.set(other,t);}
  const profiles=await profilesFor(db,[...threads.keys()]);
  // A rider hidden by a block has no readable profile; the thread is hidden with them.
  return json([...threads.values()].filter(t=>profiles.has(t.with)).map(t=>({rider:author(profiles,t.with),last_message:{body:t.last.body,created_at:t.last.created_at,mine:t.last.sender_id===owner},unread:t.unread})));
 }
 if(path==='/api/thread'){
  if(method==='GET'){
   const other=id('with');
   const profile=checked(await db.from('profiles').select('user_id,handle,display_name,location,riding_class').eq('user_id',other).maybeSingle());
   if(!profile)throw new HttpError(404,'Rider not found');
   const rows=(checked(await db.from('direct_messages').select('id,sender_id,recipient_id,body,created_at,read_at').or(`and(sender_id.eq.${owner},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${owner})`).order('created_at',{ascending:false}).limit(200))??[]) as Row[];
   checked(await db.from('direct_messages').update({read_at:new Date().toISOString()}).eq('recipient_id',owner).eq('sender_id',other).is('read_at',null));
   return json({rider:profile,messages:rows.reverse().map(m=>({id:m.id,body:m.body,created_at:m.created_at,mine:m.sender_id===owner}))});
  }
  if(method==='POST'){
   const data=messageSchema.parse(await readJson(req));
   if(data.recipient_id===owner)throw new HttpError(400,'Choose another rider to message.');screen(data.body);
   await requireProfile(db,owner);
   const result=await db.from('direct_messages').insert({...data,sender_id:owner}).select('id,body,created_at').single();
   if(result.error)saveFailed(result.error,'This message already exists.');
   const sent=result.data as Row;inBackground(()=>notifyDirectMessage(owner,data.recipient_id,{id:sent.id,body:sent.body}));
   return json({...result.data,mine:true},201);
  }
 }


 // ---- One-time notice for bikes added before new bikes became public by default. They stay private until the rider
 // answers; "public" shows those bikes and their parts lists on the profile, "private" leaves them alone. Asked once.
 if(path==='/api/sharing-notice'){
  const CUTOFF='2026-11-30T12:00:00Z';
  const decided=checked(await db.from('bike_sharing_notice').select('choice').eq('user_id',owner).maybeSingle()) as Row|null;
  const hidden=decided?[]:(checked(await db.from('bikes').select('id,manufacturer,model,model_year,nickname').eq('user_id',owner).eq('show_on_profile',false).lt('created_at',CUTOFF).order('created_at',{ascending:false}))??[]) as Row[];
  if(method==='GET')return json({show:hidden.length>0,bikes:hidden.map(b=>bikeLabel(b))});
  if(method==='POST'){
   const {choice}=z.object({choice:z.enum(['public','private'])}).strict().parse(await readJson(req));
   if(decided)return json({choice:decided.choice,changed:0});
   /* server-written table: riders can read their own row but not write it */const saved=await adminDb().from('bike_sharing_notice').insert({user_id:owner,choice});
   if(saved.error)saveFailed(saved.error,'');
   let changed=0;
   if(choice==='public'&&hidden.length){const rows=checked(await db.from('bikes').update({show_on_profile:true,build_sheet_public:true}).eq('user_id',owner).in('id',hidden.map(b=>b.id)).select('id'))??[];changed=rows.length;}
   return json({choice,changed});
  }
 }

 // ---- What BAK has learned about this rider: the rider reads every note, removes any, and can add their own.
 if(path==='/api/rider-insights'){
  if(method==='GET')return json((checked(await db.from('rider_insights').select('id,kind,area,note,source,times,updated_at').eq('user_id',owner).order('updated_at',{ascending:false}).limit(MAX_KEPT))??[]));
  if(method==='POST'){
   const body=z.object({kind:z.enum(INSIGHT_KINDS),area:z.enum(INSIGHT_AREAS).default('other'),note:z.string().trim().min(8,'Write a few more words').max(MAX_NOTE)}).strict().parse(await readJson(req));
   screen(body.note);
   const kept=cleanNotes([body],1);
   if(!kept.length)throw new HttpError(422,'Keep it to how you ride and what you like on the bike. BAK does not store health, age, family or contact details.');
   const saved=await saveRiderNotes(adminDb(),owner,kept,'rider');
   return json(saved[0]??null,201);
  }
  if(method==='DELETE'){
   const rows=checked(await adminDb().from('rider_insights').delete().eq('id',id('id')).eq('user_id',owner).select('id'));
   if(!rows?.length)throw new HttpError(404,'Note not found');
   return json({deleted:true});
  }
 }

 // ---- Finish setting up: what this rider has filled in, for the Home card (shared/setup-progress.ts)
 if(path==='/api/setup-progress'&&method==='GET'){
  const bikeId=id('bike_id');
  const bike=checked(await db.from('bikes').select('id,configuration,show_on_profile').eq('id',bikeId).eq('user_id',owner).maybeSingle()) as Row|null;
  if(!bike)throw new HttpError(404,'Bike not found');
  const profile=checked(await db.from('profiles').select('avatar_photo_id').eq('user_id',owner).maybeSingle()) as Row|null;
  const photo=(checked(await db.from('rider_photos').select('id').eq('user_id',owner).eq('kind','bike').eq('bike_id',bikeId).limit(1))??[]) as Row[];
  const post=(checked(await db.from('posts').select('id').eq('user_id',owner).is('removed_at',null).limit(1))??[]) as Row[];
  const c=(bike.configuration??{}) as Record<string,unknown>;
  return json({profile:!!profile,avatar:!!profile?.avatar_photo_id,rider_details:!!(String(c.geared_weight_lb??'').trim()||String(c.geared_weight_kg??'').trim())&&!!String(c.skill_level??'').trim(),bike_photo:photo.length>0,bike_shown:!!bike.show_on_profile,posted:post.length>0});
 }

 // ---- Garage sharing: a bike on the profile with chosen photos, and its build sheet public or private
 if(path==='/api/garage-sharing'){
  if(method==='GET'){
   const bike=checked(await db.from('bikes').select('id,show_on_profile,build_sheet_public,public_photo_ids').eq('id',id('bike_id')).eq('user_id',owner).maybeSingle()) as Row|null;
   if(!bike)throw new HttpError(404,'Bike not found');
   return json({show_on_profile:bike.show_on_profile,build_sheet_public:bike.build_sheet_public,photo_ids:bike.public_photo_ids??[]});
  }
  if(method==='PUT'){
   const data=garageSharingSchema.parse(await readJson(req));const photoIds=[...new Set(data.photo_ids)];
   if(photoIds.length){const own=(checked(await db.from('rider_photos').select('id').eq('user_id',owner).eq('kind','bike').eq('bike_id',data.bike_id).in('id',photoIds))??[]) as Row[];if(own.length!==photoIds.length)throw new HttpError(404,'Photo not found');}
   const result=await db.from('bikes').update({show_on_profile:data.show_on_profile,build_sheet_public:data.show_on_profile&&data.build_sheet_public,public_photo_ids:photoIds}).eq('id',data.bike_id).eq('user_id',owner).select('show_on_profile,build_sheet_public,public_photo_ids').maybeSingle();
   if(result.error)saveFailed(result.error,'');if(!result.data)throw new HttpError(404,'Bike not found');
   return json({show_on_profile:result.data.show_on_profile,build_sheet_public:result.data.build_sheet_public,photo_ids:result.data.public_photo_ids??[]});
  }
 }
 if(path==='/api/build-sheet'&&method==='GET'){
  const {data,error}=await db.rpc('shared_build_sheet',{p_bike:id('bike_id')});
  if(error)throw new HttpError(503,'The build sheet could not load.');
  if(!data)throw new HttpError(403,'This build sheet is private.');
  const sheet=data as Row,{parts,stock}=readInstalled(sheet.configuration as Record<string,unknown>);
  return json({bike:{id:sheet.id,label:bikeLabel(sheet),manufacturer:sheet.manufacturer,model:sheet.model,model_year:sheet.model_year,nickname:sheet.nickname??''},parts:parts.map(p=>({system:p.s,system_label:systemLabel(p.s),name:partLabel(p),brand:canonBrand(p.b),part:cleanName(p.b,p.n),size:p.v??'',color:p.k??'',detail:p.d??'',off_bike:!!p.o})),stock:stock,stock_systems:stock.map(k=>systemLabel(k))});
 }

 // ---- Blocks, reports, feedback
 if(path==='/api/blocks'){
  if(method==='GET')return json(checked(await db.from('user_blocks').select('blocked_id,created_at').eq('blocker_id',owner).order('created_at',{ascending:false}))??[]);
  if(method==='PUT'){
   const blocked=id('user_id');if(blocked===owner)throw new HttpError(400,'You cannot block yourself.');
   const result=await db.from('user_blocks').insert({blocker_id:owner,blocked_id:blocked});
   if(result.error&&result.error.code!=='23505')saveFailed(result.error,'');
   // Blocking ends following in both directions (the other rider's follow is not ours to remove without the server's own access).
   await adminDb().from('follows').delete().or(`and(follower_id.eq.${owner},followed_id.eq.${blocked}),and(follower_id.eq.${blocked},followed_id.eq.${owner})`).then(()=>{},()=>{});
   return json({blocked:true});
  }
  if(method==='DELETE'){checked(await db.from('user_blocks').delete().eq('blocker_id',owner).eq('blocked_id',id('user_id')));return json({blocked:false});}
 }
 if(path==='/api/reports'&&method==='POST'){
  const data=reportSchema.parse(await readJson(req));
  const result=await db.from('content_reports').insert({...data,reporter_id:owner}).select('id,created_at').single();
  if(result.error)saveFailed(result.error,'');
  return json({reported:true,...result.data},201);
 }
 if(path==='/api/feedback'&&method==='POST'){
  const data=feedbackSchema.parse(await readJson(req));
  const result=await db.from('feedback').insert({...data,user_id:owner}).select('id,created_at').single();
  if(result.error)saveFailed(result.error,'');
  return json({received:true,...result.data},201);
 }

 // ---- Setup log
 if(path==='/api/setup-logs'){
  if(method==='GET'){
   let query=db.from('setup_logs').select('*').eq('user_id',owner).order('recorded_at',{ascending:false}).limit(200);
   if(url.searchParams.has('bike_id'))query=query.eq('bike_id',id('bike_id'));
   return json(checked(await query)??[]);
  }
  if(method==='POST'||method==='PATCH'){
   const data=setupLogSchema.parse(await readJson(req));
   const bike=checked(await db.from('bikes').select('id').eq('id',data.bike_id).eq('user_id',owner).maybeSingle());
   if(!bike)throw new HttpError(404,'Bike not found');
   if(method==='POST'){
    const result=await db.from('setup_logs').insert({...data,user_id:owner}).select().single();
    if(result.error)saveFailed(result.error,'');
    // At a listed track, logged now: keep the weather there with it (best effort, a few seconds at most).
    if(data.track)await stampWeather('setup_logs',(result.data as Row).id,await findTrack(db,{name:data.track}),data.recorded_at);
    await learnFromResult(owner,data.result,data.change_made,data.bike_id);
    return json(result.data,201);
   }
   const {bike_id,...change}=data;
   const row=checked(await db.from('setup_logs').update(change).eq('id',id('id')).eq('user_id',owner).eq('bike_id',bike_id).select().maybeSingle());
   if(!row)throw new HttpError(404,'Setup entry not found');await learnFromResult(owner,data.result,data.change_made,bike_id);return json(row);
  }
  if(method==='DELETE'){
   const rows=checked(await db.from('setup_logs').delete().eq('id',id('id')).eq('user_id',owner).select('id'));
   if(!rows?.length)throw new HttpError(404,'Setup entry not found');return json({deleted:true});
  }
 }

 // ---- Parts catalog (exact bike only; an absent catalog is reported, never substituted)
 if(path==='/api/parts/catalog'&&method==='GET'){
  const bike=checked(await db.from('bikes').select('manufacturer,model,model_year,variant,region').eq('id',id('bike_id')).eq('user_id',owner).maybeSingle()) as Row|null;
  if(!bike)throw new HttpError(404,'Bike not found');
  const catalogs=(checked(await db.from('part_catalogs').select('id,source,source_url,scope_label,complete,assembly_count,part_count').match(exactBikeScope(bike as Pick<Bike,'manufacturer'|'model'|'model_year'|'variant'|'region'>)).order('complete',{ascending:false}).order('part_count',{ascending:false}).limit(1))??[]) as Row[];
  if(!catalogs.length)return json({catalog:null,assemblies:[]});
  const assemblies=checked(await db.from('part_assemblies').select('id,name,diagram_url,source_url,position').eq('catalog_id',catalogs[0].id).order('position',{ascending:true}).limit(400));
  return json({catalog:catalogs[0],assemblies:assemblies??[]});
 }
 // ---- Find a part: this exact bike's factory list and aftermarket list, searched by the rider's words. Nothing that is not on file for the bike.
 if(path==='/api/parts/find'&&method==='GET'){
  const bike=checked(await db.from('bikes').select('manufacturer,model,model_year,variant,region').eq('id',id('bike_id')).eq('user_id',owner).maybeSingle()) as Row|null;
  if(!bike)throw new HttpError(404,'Bike not found');
  // Under an Ask BAK answer: the rider's own part question, matched the way Ask BAK matched it.
  if(q('chat')){const c=await chatPartCards({manufacturer:String(bike.manufacturer),model:String(bike.model),model_year:Number(bike.model_year)},(q('msg')??'').slice(0,400));return json({query:c.query,factory:[],aftermarket:await withCatalog(c.parts,partnerSource(req)),has_factory_list:false,has_aftermarket_list:true});}
  const system=q('system')??'',browsing=isPartSystem(system);
  const query=browsing?'':(q('q')??'').trim().slice(0,80),patterns=browsing?factorySystemPatterns(system):termPatterns(query);
  if(!patterns.length)return json({query,factory:[],aftermarket:[],has_factory_list:false,has_aftermarket_list:false});
  const catalogs=(checked(await db.from('part_catalogs').select('id').match(exactBikeScope(bike as Pick<Bike,'manufacturer'|'model'|'model_year'|'variant'|'region'>)).order('complete',{ascending:false}).order('part_count',{ascending:false}).limit(1))??[]) as Row[];
  const make=String(bike.manufacturer),family=familyOf(make);
  // A part number typed or pasted in (2026-12-05): matched on the number itself, dashes and spaces ignored, ahead of the word matches.
  const numberKey=browsing?'':partNumberKey(query);
  const [byNumber,byWords,list]=await Promise.all([catalogs.length&&numberKey?db.rpc('part_number_search',{p_catalog:catalogs[0].id,p_key:numberKey}).then(r=>r.error?[] as Row[]:(r.data??[]) as Row[]):Promise.resolve([] as Row[]),catalogs.length?db.rpc('part_search',{p_catalog:catalogs[0].id,p_patterns:patterns}).then(r=>(checked(r)??[]) as Row[]):Promise.resolve([] as Row[]),family?loadFamily(family).then(f=>decodeFamily(f,make,String(bike.model),Number(bike.model_year))):Promise.resolve(null)]);
  const rows=[...byNumber,...byWords];
  const src=partnerSource(req);const seen=new Set<string>();const factory:FoundPart[]=[];
  for(const r of rows){const pn=String(r.part_number);if(seen.has(pn))continue;seen.add(pn);{const name=String(r.description),where=String(r.assembly),position=positionOf(name)??positionOf(where);factory.push({kind:'factory',brand:make,name,part_number:pn,numbers:[pn],where,stores:storeLinks({kind:'factory',brand:make,name,part_number:pn}),...(position?{position}:{})});}if(factory.length>=20)break;}
  // The shop view (website, and app builds from 1.0.15) asks with shop=1 and gets filters, sorting and paging; older app builds get the plain list.
  if(browsing&&q('shop')){const sort=q('sort')??'',pos=q('position')??'';
   const b=list?shopSystem(list,system,{type:q('type')||undefined,brand:q('brand')||undefined,position:pos==='front'||pos==='rear'?pos:undefined,sort:(['type','price_low','price_high','brand'].includes(sort)?sort:'type') as ShopSort,offset:Number(q('offset'))||0,limit:60}):{parts:[],types:[],brands:[],total:0};
   return json({query:'',system,types:b.types,brands:b.brands,total:b.total,...('guide' in b&&b.guide?{guide:b.guide}:{}),factory:await withCatalog(factory,src),aftermarket:await withCatalog(b.parts,src),has_factory_list:catalogs.length>0,has_aftermarket_list:!!list});}
  if(browsing){const b=list?browseSystem(list,system):{parts:[],types:[]};return json({query:'',system,types:b.types,factory:await withCatalog(factory,src),aftermarket:await withCatalog(b.parts,src),has_factory_list:catalogs.length>0,has_aftermarket_list:!!list});}
  return json({query,factory:await withCatalog(factory,src),aftermarket:await withCatalog(list?findAftermarket(list,query):[],src),has_factory_list:catalogs.length>0,has_aftermarket_list:!!list});
 }
 // ---- The parts shop's front page: every system with a count of products on file for this exact bike.
 if(path==='/api/parts/overview'&&method==='GET'){
  const bike=checked(await db.from('bikes').select('manufacturer,model,model_year').eq('id',id('bike_id')).eq('user_id',owner).maybeSingle()) as Row|null;
  if(!bike)throw new HttpError(404,'Bike not found');
  const make=String(bike.manufacturer),family=familyOf(make);
  const list=family?await loadFamily(family).then(f=>decodeFamily(f,make,String(bike.model),Number(bike.model_year))).catch(()=>null):null;
  return json({systems:list?partsOverview(list):[],has_aftermarket_list:!!list});
 }
 if(path==='/api/saved-parts'){
  if(method==='GET'){const rows=checked(await db.from('saved_parts').select('id,bike_id,kind,brand,name,part_number,created_at').eq('user_id',owner).eq('bike_id',id('bike_id')).order('created_at',{ascending:false}).limit(200)) as Row[]|null;
   // A saved aftermarket part gets back the store pages on file for that exact product.
   const hasAftermarket=(rows??[]).some(r=>r.kind==='aftermarket');let list:CatalogPart[]|null=null;
   if(hasAftermarket){const bike=checked(await db.from('bikes').select('manufacturer,model,model_year').eq('id',id('bike_id')).eq('user_id',owner).maybeSingle()) as Row|null;const family=bike?familyOf(String(bike.manufacturer)):null;
    if(bike&&family)list=await loadFamily(family).then(f=>f?decodeFamily(f,String(bike.manufacturer),String(bike.model),Number(bike.model_year)):null).catch(()=>null);}
   const linksFor=(r:Row)=>r.kind==='aftermarket'?list?.find(p=>p.brand===r.brand&&p.name===r.name&&p.pn===r.part_number)?.links:undefined;
   const cards=(rows??[]).map(r=>({...r,kind:r.kind as 'factory'|'aftermarket',brand:String(r.brand),name:String(r.name),part_number:String(r.part_number),where:'',stores:storeLinks({kind:r.kind as 'factory'|'aftermarket',brand:String(r.brand),name:String(r.name),part_number:String(r.part_number),links:linksFor(r)})}));
   return json(await withCatalog(cards as unknown as FoundPart[],partnerSource(req)));}
  if(method==='POST'){const b=savedPartSchema.parse(await readJson(req));
   const bike=checked(await db.from('bikes').select('id').eq('id',b.bike_id).eq('user_id',owner).maybeSingle());if(!bike)throw new HttpError(404,'Bike not found');
   const r=await db.from('saved_parts').upsert({user_id:owner,...b},{onConflict:'user_id,bike_id,kind,brand,name,part_number',ignoreDuplicates:true});if(r.error)throw r.error;return json({saved:true},201);}
  if(method==='DELETE'){const rows=checked(await db.from('saved_parts').delete().eq('id',id('id')).eq('user_id',owner).select('id'));if(!rows?.length)throw new HttpError(404,'Not found');return json({deleted:true});}
 }
 if(path==='/api/parts/fitment'&&method==='GET'){
  const number=(q('part_number')??'').trim();
  if(!/^[A-Za-z0-9][A-Za-z0-9 .\/-]{3,39}$/.test(number))throw new HttpError(400,'Enter a part number');
  const rows=checked(await db.rpc('part_fitment',{p_part_number:number}));
  return json({part_number:number,fits:rows??[]});
 }
 if(path==='/api/parts'&&method==='GET'){
  const assemblyId=id('assembly_id');
  const rows=await collectPages<Row>((from,to)=>db.from('parts').select('id,position,callout,part_number,description,quantity_raw,remarks',{count:'exact'}).eq('assembly_id',assemblyId).order('position',{ascending:true}).order('id',{ascending:true}).range(from,to),{label:'Parts assembly',maxRows:10000,maxBytes:10_000_000,key:row=>String(row.id)});
  // Diagram rows a rider can buy (2026-12-05): a row carries the partner store's price, stock and product page only when the
  // store's catalogue lists this exact part number as a factory part for this make. Never by name, never a generic bike page.
  // Any failure leaves the list exactly as it was.
  const src=partnerSource(req);
  if(!src||!rows.length)return json(rows);
  try{
   const asm=checked(await db.from('part_assemblies').select('name,catalog_id').eq('id',assemblyId).maybeSingle()) as Row|null;
   const cat=asm?checked(await db.from('part_catalogs').select('manufacturer').eq('id',String(asm.catalog_id)).maybeSingle()) as Row|null:null;
   if(!asm||!cat)return json(rows);
   const make=String(cat.manufacturer),seen=new Set<string>(),cards:FoundPart[]=[];
   for(const r of rows){const pn=String(r.part_number??'').trim();if(!pn||seen.has(pn))continue;seen.add(pn);cards.push({kind:'factory',brand:make,name:String(r.description),part_number:pn,numbers:[pn],where:String(asm.name),stores:[]});}
   const byNumber=new Map<string,unknown>();
   for(const c of await withCatalog(cards,src)){const s=c.stores.find(x=>x.how==='listing'&&typeof x.price==='number');if(s)byNumber.set(c.part_number,s);}
   return json(rows.map(r=>{const s=byNumber.get(String(r.part_number??'').trim());return s?{...r,store:s}:r;}));
  }catch(e){console.error('[parts] diagram store match',String((e as Error)?.message??e));return json(rows);}
 }
 return null;
}
