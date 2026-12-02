// Store-link taps, summed for the admin page. Pure, so it is tested in Node. A tap is one press of a store link in
// Find a part: which store, whether that link pays BAK, where the rider was (web, iPhone, Android) and which part.
// No rider is recorded with a tap, so nothing here can be traced to a person.
export type TapRow={store:string;source:string;paying:boolean;brand:string;part_number:string;at:string};
export type TapSummary={
 days:number;total:number;paying:number;
 by_day:{day:string;total:number;paying:number}[];
 by_store:{store:string;total:number;paying:number}[];
 by_source:{source:string;total:number}[];
 top_parts:{brand:string;part_number:string;total:number}[];
};
const dayOf=(d:Date)=>d.toISOString().slice(0,10);
/** Sums taps over the last `days` days (UTC days, today included). Days with no taps still appear, as zero. */
export function summarizeTaps(rows:TapRow[],now:Date,days=30):TapSummary{
 const first=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()-(days-1)));
 const byDay=new Map<string,{total:number;paying:number}>();
 for(let i=0;i<days;i++)byDay.set(dayOf(new Date(first.getTime()+i*86400_000)),{total:0,paying:0});
 const stores=new Map<string,{total:number;paying:number}>(),sources=new Map<string,number>(),parts=new Map<string,{brand:string;part_number:string;total:number}>();
 let total=0,paying=0;
 for(const r of rows){
  const at=new Date(r.at);if(Number.isNaN(at.getTime()))continue;
  const day=byDay.get(dayOf(at));if(!day)continue;
  total++;day.total++;if(r.paying){paying++;day.paying++;}
  const s=stores.get(r.store)??{total:0,paying:0};s.total++;if(r.paying)s.paying++;stores.set(r.store,s);
  sources.set(r.source,(sources.get(r.source)??0)+1);
  if(r.part_number){const key=r.brand+'|'+r.part_number,p=parts.get(key)??{brand:r.brand,part_number:r.part_number,total:0};p.total++;parts.set(key,p);}
 }
 const desc=<T extends {total:number}>(a:T,b:T)=>b.total-a.total;
 return {days,total,paying,
  by_day:[...byDay].map(([day,v])=>({day,...v})),
  by_store:[...stores].map(([store,v])=>({store,...v})).sort((a,b)=>desc(a,b)||a.store.localeCompare(b.store)),
  by_source:[...sources].map(([source,n])=>({source,total:n})).sort(desc),
  top_parts:[...parts.values()].sort((a,b)=>desc(a,b)||a.part_number.localeCompare(b.part_number)).slice(0,20)};
}
