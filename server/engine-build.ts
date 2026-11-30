// Engine build reference: the passages of BAK's engine building and tuning reference that bear on this question
// (porting, pipes, compression and squish, cams and valve gear, clutch, inertia, gearing, fuelling, testing a part).
// The passages are server/engine-build-pages.ts, generated from the packet by scripts/engine-build/build_pages.py and
// sent as printed, so no figure is re-typed. Plan: docs/plans/RIDER_LEARNING_AND_BUILD_ADVICE.md, step 2.
import {ENGINE_BUILD_PAGES,type EnginePage} from './engine-build-pages.ts';

/** Riders get the reference only once it has been measured against today's answers (docs/plans/SPECIALISTS.md rule). */
// Measured 2026-11-30 on ten engine build questions, with and without (docs/plans/RIDER_LEARNING_AND_BUILD_ADVICE.md):
// one clearly better, nine level, none worse, nothing invented, no slower. On since then.
export const ENGINE_BUILD_LIVE=true;
/** Questions about building, modifying or tuning an engine for power or feel, or the rider-feel complaints the reference opens with. */
const TOPIC=/\b(port(s|ed|ing)?|time.?area|blowdown|transfer|exhaust port|pipe|expansion chamber|header|silencer|muffler|big.?bore|bore|stroker?|displacement|compression|squish|head (mod|work|insert)|dome|insert|cam(s|shaft)?|valve spring|valve train|titanium|cam chain|tensioner|flywheel|inertia|crank|balance|lighten|clutch|rekluse|slipper|auto.?clutch|gearing|sprocket|dyno|horsepower|\bhp\b|torque|power ?band|powerband|over.?rev|bottom.?end|mid.?range|top.?end|hit|signs? off|falls? off the pipe|won'?t pull|flat|bog|hop.?up|build|mod(s|ded|ified|ification)?|more power|faster|race (gas|fuel)|octane|ignition|timing|map(ping)?|ecu|jet(s|ting)?|needle|reed|power ?valve|piston|ring|plating|nikasil|hone|leak.?down|detonat|ping|knock|seiz|overheat|oil (pump|pressure|jet)|blueprint)/i;
const STOP=new Set('the and for with that this what which when where does have from your about into than then them they their there will would could should just like want need make made more most some very much many been being were also only over under after before while still even'.split(' '));
/** Words that carry meaning, with a plural "s" dropped so "pipes" and "pipe" meet. */
const words=(s:string)=>(s.toLowerCase().match(/[a-z][a-z0-9-]{2,}/g)??[]).filter(w=>!STOP.has(w)).map(w=>w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w);
const TWO=/two-stroke|port height|time-area|reed|expansion chamber|power valve|blowdown|chamber choices|premix|85 sx/i,FOUR=/four-stroke|camshaft|cam card|cam chain|valve|head ports|efi|fuel injection|tf 250|450 sx-f/i;
type Indexed={page:EnginePage;title:Set<string>;body:Map<string,number>;two:boolean;four:boolean};
const INDEX:Indexed[]=ENGINE_BUILD_PAGES.map(page=>{const body=new Map<string,number>();for(const w of words(page.text))body.set(w,(body.get(w)??0)+1);const head=page.category+' '+page.title;return {page,title:new Set(words(head)),body,two:TWO.test(head),four:FOUR.test(head)&&!TWO.test(head)};});
export type EngineKind={engine?:'2-stroke'|'4-stroke';/** the rider's model, so a passage measured on that very bike comes first */model?:string};
/** "85 SX 19/16" -> /85[ -]?SX(?![A-Za-z0-9])/: the model as a passage would print it, never matching a longer name (YZ250 is not YZ250F). */
const modelPattern=(model:string)=>{const base=model.replace(/\s+\d+\/\d+$/,'').trim();if(base.length<3)return null;return new RegExp('(?<![A-Za-z0-9])'+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[ -]+/g,'[ -]?')+'(?![A-Za-z0-9])','i');};
/** Up to three passages for this question, best first; null when the question is not about building or tuning an engine.
 *  A short follow-up ("what about the pipe?") is read together with the last few things the rider said. */
export function engineBuildReference(message:string,history:string[]=[],kind:EngineKind={},max=3,budget=11000){
 const msg=message??'';let text=msg;
 if(!TOPIC.test(msg)){if(msg.trim().length>160)return null;const recent=history.slice(-3).join('\n');if(!TOPIC.test(recent))return null;text=recent+'\n'+msg;}
 const q=new Set(words(text));if(!q.size)return null;
 const mine=kind.model?modelPattern(kind.model):null;
 const scored=INDEX.map(x=>{
  let s=0;for(const w of q){if(x.title.has(w))s+=6;const n=x.body.get(w);if(n)s+=1+Math.min(n,6)*0.5;}
  // a passage written for the other engine type is rarely the one a rider needs
  if(kind.engine==='2-stroke'&&x.four)s*=0.35;if(kind.engine==='4-stroke'&&x.two)s*=0.35;
  // a passage that names the rider's own model (a measured test, a fitment table) outranks a general one
  if(mine&&s>0&&mine.test(x.page.category+' '+x.page.title+' '+x.page.text))s=s*1.6+8;
  return {x,s};
 }).filter(r=>r.s>=7).sort((a,b)=>b.s-a.s);
 const picked:EnginePage[]=[];let used=0;
 for(const r of scored){if(picked.length>=max)break;if(used+r.x.page.text.length>budget&&picked.length)continue;picked.push(r.x.page);used+=r.x.page.text.length;}
 if(!picked.length)return null;
 return {rules:'Follow ENGINE BUILD REFERENCE.',passages:picked.map(p=>({section:p.category,title:p.title,text:p.text}))};
}
