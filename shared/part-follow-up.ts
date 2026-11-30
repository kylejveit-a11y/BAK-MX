/** "How is that part working out?" (pure, tested). The server notes the day each part first appears on a bike's build
 *  sheet (configuration.parts_added) and which ones BAK has already asked about (configuration.parts_asked), so a part
 *  fitted a week or more ago is asked about once. Parts that were on the sheet before this existed have no date and
 *  are never asked about. */
import {readInstalled,partLabel,type InstalledPart} from './installed-parts.ts';
type Config=Record<string,unknown>|null|undefined;
export const partKey=(p:Pick<InstalledPart,'s'|'b'|'n'>)=>[p.s,p.b,p.n].join('|').toLowerCase().replace(/\s+/g,' ').trim().slice(0,160);
const dates=(v:unknown):Record<string,string>=>{const out:Record<string,string>={};if(v&&typeof v==='object'&&!Array.isArray(v))for(const [k,d] of Object.entries(v as Record<string,unknown>))if(typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d))out[k]=d;return out;};
/** The configuration to save: every part new to the sheet gets today's date; dates and asked marks for parts no longer
 *  on the sheet are dropped; whatever the app sent for these two maps is ignored in favour of what was stored. */
export function stampPartsAdded(previous:Config,next:Record<string,unknown>,today:string):Record<string,unknown>{
 const before=new Set(readInstalled(previous).parts.map(partKey)),wasAdded=dates(previous?.parts_added),wasAsked=dates(previous?.parts_asked);
 const added:Record<string,string>={},asked:Record<string,string>={};
 for(const p of readInstalled(next).parts){const k=partKey(p);if(wasAdded[k])added[k]=wasAdded[k];else if(!before.has(k))added[k]=today;if(wasAsked[k])asked[k]=wasAsked[k];}
 const out:{[k:string]:unknown}={...next};
 if(Object.keys(added).length)out.parts_added=added;else delete out.parts_added;
 if(Object.keys(asked).length)out.parts_asked=asked;else delete out.parts_asked;
 return out;
}
/** Up to two fitted parts added between 5 and 60 days ago that BAK has not asked about, oldest first. */
export function partsToAskAbout(configuration:Config,now=Date.now(),max=2){
 const added=dates(configuration?.parts_added),asked=dates(configuration?.parts_asked);
 return readInstalled(configuration).parts.filter(p=>!p.o).map(p=>({p,k:partKey(p)})).filter(x=>added[x.k]&&!asked[x.k])
  .map(x=>({key:x.k,part:partLabel(x.p),system:x.p.s,days_ago:Math.round((now-new Date(added[x.k]+'T12:00:00Z').getTime())/86400e3)}))
  .filter(x=>x.days_ago>=5&&x.days_ago<=60).sort((a,b)=>b.days_ago-a.days_ago).slice(0,max);
}
/** The asked marks to store once BAK has been handed those parts to ask about. */
export const markAsked=(configuration:Config,keys:string[],today:string)=>({...dates(configuration?.parts_asked),...Object.fromEntries(keys.map(k=>[k,today]))});
