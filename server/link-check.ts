/** A slow, polite check that the product pages stored against parts still open. A few pages each run, never more than
 *  one request to the same site per run, with BAK MX named in the request. A page that answers "gone" twice, a day apart,
 *  is marked dead. A site that refuses or rate-limits the check is left alone for a week: its pages stay "unknown", and
 *  nothing is done to get around the refusal. MotoSport pages are not fetched here; the store catalogue covers them. */
import {adminDb,checked} from './database.ts';
import {loadFamily} from './part-options.ts';

const FAMILIES=['ktm-family','yamaha','honda','kawasaki','suzuki','triumph'],PER_RUN=12,RECHECK_DAYS=21,PAUSE_DAYS=7;
const NOT_A_PAGE=/\.pdf($|\?)|wsimg\.com/i;
type Check={url:string;host:string;status:number|null;state:string;checked_at:string;first_failed_at:string|null};
/** Every stored product page, once, apart from MotoSport's (covered by the catalogue) and files that are not pages. */
export async function storedPages():Promise<string[]>{
 const out=new Set<string>();
 for(const name of FAMILIES){const f=await loadFamily(name).catch(()=>null);if(!f)continue;
  for(const it of f.items)for(const u of it.u??[]){const url=(f.sellers[u[0]]??'')+u[1];if(u[0]!=='ms'&&/^https:\/\//.test(url)&&!NOT_A_PAGE.test(url)&&!/motosport\.com/.test(url))out.add(url);}}
 return [...out].sort();
}
/** What one answer means. 404 and 410 are "gone"; a refusal or rate limit is the site saying no to the check itself. */
export function readStatus(status:number):'ok'|'gone'|'refused'|'unknown'{
 if(status>=200&&status<400)return 'ok';
 if(status===404||status===410)return 'gone';
 if(status===401||status===403||status===429)return 'refused';
 return 'unknown';
}
export async function runLinkCheck(now=new Date()):Promise<{checked:number;gone:number;refused:number;total:number}>{
 const db=adminDb(),pages=await storedPages();
 const known=new Map<string,Check>();
 for(let from=0;;from+=1000){const rows=(checked(await db.from('store_link_checks').select('*').order('url').range(from,from+999))??[]) as Check[];rows.forEach(r=>known.set(r.url,r));if(rows.length<1000)break;}
 const paused=new Set(((checked(await db.from('store_link_hosts').select('host,paused_until'))??[]) as {host:string;paused_until:string|null}[]).filter(h=>h.paused_until&&Date.parse(h.paused_until)>now.getTime()).map(h=>h.host));
 const stale=now.getTime()-RECHECK_DAYS*86400_000,day=86400_000;
 // Oldest first: never-checked pages, then pages waiting for their second look, then the routine re-check.
 const due=pages.map(url=>({url,host:new URL(url).host,k:known.get(url)})).filter(p=>!paused.has(p.host)&&(!p.k||(p.k.state==='gone-once'&&Date.parse(p.k.checked_at)<now.getTime()-day)||(p.k.state!=='gone-once'&&p.k.state!=='dead'&&Date.parse(p.k.checked_at)<stale)))
  .sort((a,b)=>(a.k?Date.parse(a.k.checked_at):0)-(b.k?Date.parse(b.k.checked_at):0));
 const picked:typeof due=[],hosts=new Set<string>();
 for(const p of due){if(hosts.has(p.host))continue;hosts.add(p.host);picked.push(p);if(picked.length>=PER_RUN)break;}
 let gone=0,refused=0;
 await Promise.all(picked.map(async p=>{
  let status:number|null=null;
  try{const res=await fetch(p.url,{method:'GET',redirect:'follow',headers:{'User-Agent':'BAK MX link check (support@bakmx.com)',Accept:'text/html'},signal:AbortSignal.timeout(15000)});status=res.status;await res.body?.cancel().catch(()=>{});}catch{status=null;}
  const read=status===null?'unknown':readStatus(status),at=now.toISOString();
  if(read==='refused'){refused++;await db.from('store_link_hosts').upsert({host:p.host,paused_until:new Date(now.getTime()+PAUSE_DAYS*day).toISOString(),note:`answered ${status} to the check`});}
  const state=read==='ok'?'ok':read==='gone'?(p.k?.state==='gone-once'?'dead':'gone-once'):'unknown';
  if(state==='dead')gone++;
  await db.from('store_link_checks').upsert({url:p.url,host:p.host,status,state,checked_at:at,first_failed_at:read==='gone'?(p.k?.first_failed_at??at):null});
 }));
 return {checked:picked.length,gone,refused,total:pages.length};
}
