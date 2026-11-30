/** What BAK learns about a rider over time (pure, tested). One short sentence per note, sorted into a kind and an area.
 *  Notes come from the rider's own words in Ask BAK or are typed in by the rider; the rider can see and remove every one. */
export const INSIGHT_KINDS=['likes','dislikes','goal','limit','habit'] as const;
export const INSIGHT_AREAS=['suspension','engine','handling','controls','parts','riding','budget','wrenching','other'] as const;
export type InsightKind=typeof INSIGHT_KINDS[number];
export type InsightArea=typeof INSIGHT_AREAS[number];
export type RiderNote={kind:InsightKind;area:InsightArea;note:string};
export type RiderInsight=RiderNote&{id:string;source:'rider'|'ask_bak';times:number;updated_at:string};
export const KIND_LABEL:Record<InsightKind,string>={likes:'Likes',dislikes:'Doesn’t like',goal:'Working toward',limit:'Limits',habit:'How you ride'};
export const AREA_LABEL:Record<InsightArea,string>={suspension:'Suspension',engine:'Engine',handling:'Handling',controls:'Controls',parts:'Parts',riding:'Riding',budget:'Budget',wrenching:'Wrenching',other:'Other'};
export const MAX_NOTE=200,MAX_KEPT=60,MAX_IN_PROMPT=24;

/** Not kept, whoever wrote it: health and injuries, age, family, money beyond a parts budget, contact details, where they live. */
const PRIVATE=/\b(injur|surgery|surgeries|broken (arm|leg|wrist|collarbone|back)|concussion|diagnos|medicat|arthritis|disab|pregnan|depress|anxiety|adhd|diabet|years? old|\d{1,2}[- ]?(yo|y\/o)\b|my (son|daughter|kid|wife|husband|girlfriend|boyfriend|dad|mom)|salary|paycheck|debt|rent\b|mortgage|divorc|address|phone number|e-?mail|lives? in|live in)\b|@|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/i;
/** Two notes that say the same thing in slightly different words count as one. */
export const noteKey=(note:string)=>note.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g,' ').replace(/\b(a|an|the|rider|they|their|prefers?|likes?|wants?|to|of|on|in|for|and|is|are|with)\b/g,' ').replace(/\s+/g,' ').trim();
const isKind=(k:unknown):k is InsightKind=>INSIGHT_KINDS.includes(k as InsightKind),isArea=(a:unknown):a is InsightArea=>INSIGHT_AREAS.includes(a as InsightArea);
/** Notes worth keeping from a raw list: well-formed, about riding and the bike, nothing private, no repeats. */
export function cleanNotes(raw:unknown,max=3):RiderNote[]{
 if(!Array.isArray(raw))return [];
 const out:RiderNote[]=[],seen=new Set<string>();
 for(const r of raw){
  const x=r as {kind?:unknown;area?:unknown;note?:unknown};
  const note=typeof x?.note==='string'?x.note.replace(/\s+/g,' ').trim().slice(0,MAX_NOTE):'';
  if(note.length<8||!isKind(x.kind)||PRIVATE.test(note))continue;
  const key=noteKey(note);if(key.length<6||seen.has(key))continue;
  seen.add(key);out.push({kind:x.kind,area:isArea(x.area)?x.area:'other',note});
  if(out.length>=max)break;
 }
 return out;
}
/** The compact form each answer is given: newest first, at most MAX_IN_PROMPT. */
export function insightsForPrompt(list:Pick<RiderInsight,'kind'|'area'|'note'|'times'|'source'>[]){
 return list.slice(0,MAX_IN_PROMPT).map(i=>({kind:i.kind,area:i.area,note:i.note,...(i.times>1?{came_up:i.times}:{}),...(i.source==='rider'?{written_by_rider:true}:{})}));
}

const AREA_WORDS:[InsightArea,RegExp][]=[['suspension',/fork|shock|sag|click|spring|rebound|compression|preload|valv|damp/i],['engine',/jet|needle|pipe|exhaust|map|ignition|timing|port|piston|cam|reed|carb|fuel|gearing|sprocket|flywheel|clutch/i],['handling',/bar|clamp|offset|tire|tyre|pressure|height|linkage|wheelbase|steering/i],['controls',/lever|grip|peg|seat|throttle|brake/i]];
export const areaOf=(text:string):InsightArea=>AREA_WORDS.find(([,re])=>re.test(text))?.[0]??'other';
/** A result the rider recorded themself (setup log, "Tried it?" under coaching) as a note: what they tried and whether it
 *  was better or worse. "No change" and "not tested" teach nothing about what they like, so they make no note. */
export function resultNote(result:string,what:string,area?:InsightArea):RiderNote|null{
 const text=what.replace(/\s+/g,' ').trim();
 if(text.length<4||(result!=='better'&&result!=='worse'))return null;
 const lead=result==='better'?'Rated better: ':'Rated worse: ';
 return {kind:result==='better'?'likes':'dislikes',area:area??areaOf(text),note:(lead+text).slice(0,MAX_NOTE)};
}
