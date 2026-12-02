/** MotoSport's product catalogue, read through the partner network's own data connection (approved under the partner
 *  agreement, which licenses the catalogue's pictures and links for advertising its products). Read-only: the access
 *  token is limited to the catalogue paths. The account id and token live in the server's settings and are never
 *  returned, logged or sent to a rider. */
import {z} from 'zod';
import {HttpError,readJson} from './validation.ts';
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
import {evalToken} from './eval-access.ts';
import {adminDb,checked} from './database.ts';
import type {FoundPart,StoreLink} from '../shared/parts-hunter.ts';
import {partnerUrl,type PartnerSource} from '../shared/store-partner.ts';

const BASE='https://api.impact.com';
export const catalogConfigured=()=>Boolean(process.env.IMPACT_ACCOUNT_SID&&process.env.IMPACT_AUTH_TOKEN);
/** One read from the catalogue connection. `path` is everything after the account id, e.g. '/Catalogs'. */
export async function catalogGet(path:string,params:Record<string,string|number|undefined>={}):Promise<unknown>{
 const sid=process.env.IMPACT_ACCOUNT_SID,token=process.env.IMPACT_AUTH_TOKEN;
 if(!sid||!token)throw new HttpError(503,'The store catalogue is not set up');
 if(!/^\/Catalogs(\/[\w-]+)*$/.test(path))throw new HttpError(400,'Not a catalogue path');
 const qs=new URLSearchParams();for(const [k,v] of Object.entries(params))if(v!==undefined&&v!=='')qs.set(k,String(v));
 const res=await fetch(`${BASE}/Mediapartners/${encodeURIComponent(sid)}${path}${qs.size?'?'+qs:''}`,{headers:{Authorization:'Basic '+Buffer.from(`${sid}:${token}`).toString('base64'),Accept:'application/json','User-Agent':'BAK MX catalogue sync (support@bakmx.com)'},signal:AbortSignal.timeout(60000)});
 const text=await res.text();
 if(!res.ok)throw new HttpError(502,`Catalogue answered ${res.status}: ${scrub(text).slice(0,300)}`);
 try{return JSON.parse(text);}catch{throw new HttpError(502,'Catalogue answer was not readable');}
}
/** Nothing that could carry a credential or the account id leaves the server. */
function scrub(text:string){const sid=process.env.IMPACT_ACCOUNT_SID,token=process.env.IMPACT_AUTH_TOKEN;let t=text;for(const s of [sid,token])if(s)t=t.split(s).join('[hidden]');return t;}
const SECRET_KEYS=/^(FTPLocations|Locations|.*Password.*|.*Token.*|.*Secret.*|.*Credential.*)$/i;
export function safe(value:unknown):unknown{
 if(Array.isArray(value))return value.map(safe);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value as Record<string,unknown>).filter(([k])=>!SECRET_KEYS.test(k)).map(([k,v])=>[k,safe(v)]));
 return typeof value==='string'?scrub(value):value;
}
/** Test access, behind the evaluation token: look at what the catalogue holds before anything is built on it. */
const probe=z.object({op:z.enum(['catalogs','catalog','items','search','sync','status','links','taps']),catalog_id:z.string().regex(/^\d{1,12}$/).optional(),query:z.string().max(300).optional(),page:z.number().int().min(1).max(100000).optional(),page_size:z.number().int().min(1).max(100).optional(),after:z.string().max(300).optional()}).strict();
export async function handleEvalCatalog(req:Request):Promise<Response>{
 await evalToken(req);
 const p=probe.parse(await readJson(req));
 if(p.op==='links'){const {runLinkCheck}=await import('./link-check.ts');return json(await runLinkCheck());}
 if(p.op==='taps')return json(checked(await adminDb().from('store_taps').select('store,source,paying,at').order('at',{ascending:false}).limit(50)));
 if(p.op==='sync')return json(await syncStoreCatalog(true));
 if(p.op==='status')return json(checked(await adminDb().from('store_catalog_sync').select('*').eq('store',STORE).maybeSingle()));
 if(p.op==='catalogs')return json(safe(await catalogGet('/Catalogs')));
 if(p.op==='search')return json(safe(await catalogGet('/Catalogs/ItemSearch',{Query:p.query,Page:p.page,PageSize:p.page_size??20})));
 if(!p.catalog_id)throw new HttpError(400,'catalog_id is needed');
 if(p.op==='catalog')return json(safe(await catalogGet(`/Catalogs/${p.catalog_id}`)));
 return json(safe(await catalogGet(`/Catalogs/${p.catalog_id}/Items`,{Query:p.query,Page:p.page,PageSize:p.page_size??20,AfterId:p.after})));
}

// ---- Copying the catalogue into BAK MX's own database, so parts on file can be matched to a store product by the
// maker's part number without asking the network on every screen.
const STORE='motosport',CATALOG_ID='22215',PAGE=1000,BUDGET_MS=80_000,REFRESH_MS=20*3600_000;
type Item={CatalogItemId?:string;ParentSku?:string;Name?:string;Mpn?:string;ImageUrl?:string;CurrentPrice?:string;OriginalPrice?:string;StockAvailability?:string;Url?:string;Category?:string;SubCategory?:string};
type SyncRow={store:string;run_started_at:string|null;cursor:string|null;items_seen:number;finished_at:string|null};
/** The maker's part number as a lookup key: letters and digits only, upper case ('84103-392-000' -> '84103392000'). */
export const mpnKey=(pn:string)=>pn.toUpperCase().replace(/[^A-Z0-9]/g,'');
const money=(v?:string)=>{const n=Number(v);return v&&Number.isFinite(n)&&n>0&&n<100000?n:null;};
const HTTPS=/^https:\/\/[^\s"'<>]+$/;
/** The store's own page for a product, as a lookup key: the page's path, lower case ('ride-engineering-brake-line'). */
export function pageKey(url:string):string{
 try{let u=new URL(url);const inner=u.searchParams.get('u');if(inner&&/^https:\/\//.test(inner))u=new URL(inner);
  return /(^|\.)motosport\.com$/i.test(u.host)?decodeURIComponent(u.pathname).replace(/^\/+|\/+$/g,'').toLowerCase().slice(0,200):'';}catch{return '';}
}
export function catalogRow(i:Item,seen:string){
 const sku=String(i.CatalogItemId??'').trim(),name=String(i.Name??'').trim(),url=String(i.Url??'').trim();
 if(!sku||!name||!HTTPS.test(url)||sku.length>80)return null;
 const mpn=String(i.Mpn??'').trim().slice(0,80),image=String(i.ImageUrl??'').trim();
 return {store:STORE,sku,parent_sku:String(i.ParentSku??'').trim().slice(0,80),name:name.slice(0,300),mpn,mpn_key:mpnKey(mpn),image_url:HTTPS.test(image)?image:'',price:money(i.CurrentPrice),list_price:money(i.OriginalPrice),in_stock:i.StockAvailability==='InStock',url,page_key:pageKey(url),category:String(i.Category??'').slice(0,80),subcategory:String(i.SubCategory??'').slice(0,80),seen_at:seen};
}
/** One step of the copy: starts a run when the last one is older than 20 hours, then reads pages until the time budget
 *  is used and remembers where it stopped. When the last page is in, products the run did not see are marked out of stock. */
export async function syncStoreCatalog(force=false):Promise<{state:string;items_seen:number;pages?:number}>{
 if(!catalogConfigured())return {state:'not set up',items_seen:0};
 const db=adminDb(),t0=Date.now();
 let row=checked(await db.from('store_catalog_sync').select('*').eq('store',STORE).maybeSingle()) as SyncRow|null;
 const running=!!row?.run_started_at&&(!row.finished_at||row.finished_at<row.run_started_at);
 if(!running){
  if(!force&&row?.finished_at&&Date.now()-Date.parse(row.finished_at)<REFRESH_MS)return {state:'fresh',items_seen:row.items_seen};
  row={store:STORE,run_started_at:new Date().toISOString(),cursor:null,items_seen:0,finished_at:row?.finished_at??null};
  checked(await db.from('store_catalog_sync').upsert({...row,last_error:null,updated_at:new Date().toISOString()}));
 }
 let cursor=row!.cursor,seen=row!.items_seen,pages=0;const started=row!.run_started_at!;
 try{
  while(Date.now()-t0<BUDGET_MS){
   const page=await catalogGet(`/Catalogs/${CATALOG_ID}/Items`,{PageSize:PAGE,AfterId:cursor??undefined}) as {Items?:Item[];'@nextpageuri'?:string};
   const rows=(page.Items??[]).map(i=>catalogRow(i,new Date().toISOString())).filter((r):r is NonNullable<typeof r>=>!!r);
   const unique=[...new Map(rows.map(r=>[r.sku,r])).values()];
   for(let i=0;i<unique.length;i+=500)checked(await db.from('store_catalog_items').upsert(unique.slice(i,i+500),{onConflict:'store,sku'}));
   seen+=unique.length;pages++;
   const next=/[?&]AfterId=([^&]+)/.exec(page['@nextpageuri']??'')?.[1];
   if(!next||!(page.Items??[]).length){
    // Finished: anything this run did not see is no longer in the store's catalogue.
    checked(await db.from('store_catalog_items').update({in_stock:false}).eq('store',STORE).lt('seen_at',started).eq('in_stock',true));
    checked(await db.from('store_catalog_sync').update({cursor:null,items_seen:seen,finished_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('store',STORE));
    return {state:'finished',items_seen:seen,pages};
   }
   cursor=decodeURIComponent(next);
   checked(await db.from('store_catalog_sync').update({cursor,items_seen:seen,updated_at:new Date().toISOString()}).eq('store',STORE));
  }
 }catch(e){await db.from('store_catalog_sync').update({last_error:scrub(String((e as Error)?.message??e)).slice(0,400),updated_at:new Date().toISOString()}).eq('store',STORE);throw e;}
 return {state:'running',items_seen:seen,pages};
}

// ---- Putting the catalogue on the part cards. A part on file gets the store's photo, today's price and stock only
// when the catalogue has that exact maker part number; nothing is matched by name, so nothing is guessed.
type CatRow={sku:string;name:string;mpn_key:string;page_key?:string;image_url:string;price:number|null;list_price:number|null;in_stock:boolean;url:string;category:string};
const MAKERS=['honda','yamaha','kawasaki','suzuki','ktm','husqvarna','gasgas','gas gas','triumph','beta','cobra','polaris','can-am','harley'];
const GROUP:Record<string,string[]>={ktm:['ktm','husqvarna','gasgas','gas gas'],husqvarna:['ktm','husqvarna','gasgas','gas gas'],gasgas:['ktm','husqvarna','gasgas','gas gas']};
const flat=(s:string)=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
/** Is this catalogue product really the part on file? Same number is not enough: the maker has to agree too. */
export function sameProduct(p:Pick<FoundPart,'kind'|'brand'>,row:Pick<CatRow,'name'|'category'>):boolean{
 const name=row.name.toLowerCase();
 if(p.kind==='factory'){
  if(row.category!=='OEM')return false;
  const make=p.brand.toLowerCase().replace(/[^a-z]/g,''),mine=GROUP[make]??[make];
  return !MAKERS.some(m=>!mine.includes(m)&&new RegExp(`\\b${m}\\b`).test(name));
 }
 if(row.category==='OEM')return false;
 const title=flat(row.name);
 return brandNames(p.brand).some(b=>title.includes(b));
}
/** The names a maker goes by in a store title: 'All Balls Racing' is sold as 'All Balls', a KTM PowerParts part also
 *  as Husqvarna or GasGas Technical Accessories (same part, same number), Yamaha's own as GYTR. */
const TRADE_WORDS=/\s+(racing products|performance products|sprockets|lubricants|performance|suspension|racing|hardware|brakes|carbon|inventions|filter|levers|motorsports|products|technical accessories|powerparts|genuine accessories|usa|inc\.?)$/i;
const SAME_HOUSE=[['ktm','husqvarna','gasgas'],['yamaha','gytr']];
export function brandNames(brand:string):string[]{
 const out=new Set<string>();
 for(const part of brand.replace(/\s*\(.*\)$/,'').split('/')){
  let b=part.trim();for(let i=0;i<2;i++)b=b.replace(TRADE_WORDS,'');
  const f=flat(b);if(f.length<2)continue;
  const house=SAME_HOUSE.find(h=>h.some(n=>f.startsWith(n)||f.endsWith(n)));
  if(house)house.forEach(n=>out.add(n));else out.add(f);
 }
 return [...out];
}
/** Every way this part's numbers may be written as one catalogue key. Numbers on file are separated by spaces,
 *  commas or slashes, but some makers print one number in groups ('FXAF 10001 55NO'), so neighbouring groups are also
 *  tried joined. The first key is always the first number on file. */
export function numberKeys(p:Pick<FoundPart,'part_number'|'numbers'>):string[]{
 const out:string[]=[];
 for(const text of [p.part_number,...(p.numbers??[])])for(const seg of text.split(/[,;\/]+/)){
  const t=seg.trim().split(/\s+/).map(mpnKey).filter(Boolean);
  for(let i=0;i<t.length;i++){out.push(t[i]);if(i+1<t.length)out.push(t[i]+t[i+1]);if(i+2<t.length)out.push(t[i]+t[i+1]+t[i+2]);}
 }
 return [...new Set(out.filter(k=>k.length>=5&&k.length<=40))];
}
/** The plain store page behind a tracking link, for when partner links are switched off. */
const plainPage=(url:string)=>{try{const u=new URL(url).searchParams.get('u');return u&&/^https:\/\/(www\.)?motosport\.com\//.test(u)?u:url;}catch{return url;}};
export function applyCatalog(parts:FoundPart[],rows:CatRow[],source:PartnerSource,partnersOn=true):FoundPart[]{
 const byKey=new Map<string,CatRow[]>();for(const r of rows){const l=byKey.get(r.mpn_key);if(l)l.push(r);else byKey.set(r.mpn_key,[r]);}
 const byPage=new Map<string,CatRow[]>();for(const r of rows)if(r.page_key){const l=byPage.get(r.page_key);if(l)l.push(r);else byPage.set(r.page_key,[r]);}
 return parts.map(p=>{
  const keys=numberKeys(p);
  const hits=keys.flatMap(k=>byKey.get(k)??[]).filter(r=>sameProduct(p,r)&&r.price!==null);
  if(!hits.length){
   // No number in common, but the part already has this store's page on file: the same page in the catalogue is the same product.
   const own=p.stores.find(s=>s.store==='MotoSport'&&s.how==='listing'),slug=own?pageKey(own.url):'';
   const same=slug&&!slug.startsWith('oem-parts/')?(byPage.get(slug)??[]).filter(r=>r.price!==null):[];
   if(!own||!same.length)return p;
   const price=Math.min(...same.map(r=>r.price!)),inStock=same.some(r=>r.in_stock),image=p.kind==='aftermarket'?(same.find(r=>r.image_url)?.image_url??''):'';
   const stores=[{...own,url:partnersOn?partnerUrl(own.url,source):own.url,price,in_stock:inStock},...p.stores.filter(s=>s!==own)];
   const all=stores.map(s=>s.price).filter((n):n is number=>typeof n==='number');
   return {...p,stores,...(image?{image}:{}),price_from:Math.min(...all)} as FoundPart;
  }
  // The first number on file is the product itself; other numbers are its sizes and versions.
  const first=hits.filter(r=>r.mpn_key===keys[0]),pool=first.length?first:hits;
  const best=[...pool].sort((a,b)=>Number(b.in_stock)-Number(a.in_stock)||(a.price??1e9)-(b.price??1e9))[0];
  const link:StoreLink={store:'MotoSport',url:partnersOn?`${best.url}${best.url.includes('?')?'&':'?'}subId1=${source}`:plainPage(best.url),how:'listing',price:best.price!,in_stock:best.in_stock,...(best.list_price&&best.list_price>best.price!?{was:best.list_price}:{})};
  const stores=[link,...p.stores.filter(s=>s.store!=='MotoSport')];
  const prices=stores.map(s=>s.price).filter((n):n is number=>typeof n==='number');
  const image=p.kind==='aftermarket'?(pool.find(r=>r.image_url)?.image_url??''):'';
  return {...p,stores,...(image?{image}:{}),...('price_from' in p||prices.length?{price_from:Math.min(...prices)}:{})} as FoundPart;
 });
}
/** Add the store catalogue to a list of part cards. Any failure leaves the cards exactly as they were. */
export async function withCatalog(parts:FoundPart[],source:PartnerSource|null):Promise<FoundPart[]>{
 if(!source||!parts.length)return parts;
 try{
  const keys=[...new Set(parts.flatMap(numberKeys))].slice(0,900);
  const db=adminDb(),rows:CatRow[]=[];
  for(let i=0;i<keys.length;i+=200)rows.push(...((checked(await db.from('store_catalog_items').select('sku,name,mpn_key,page_key,image_url,price,list_price,in_stock,url,category').eq('store',STORE).in('mpn_key',keys.slice(i,i+200)).limit(2000))??[]) as CatRow[]));
  const pages=[...new Set(parts.flatMap(p=>p.stores.filter(s=>s.store==='MotoSport'&&s.how==='listing').map(s=>pageKey(s.url))).filter(k=>k&&!k.startsWith('oem-parts/')))].slice(0,300);
  for(let i=0;i<pages.length;i+=100)rows.push(...((checked(await db.from('store_catalog_items').select('sku,name,mpn_key,page_key,image_url,price,list_price,in_stock,url,category').eq('store',STORE).in('page_key',pages.slice(i,i+100)).limit(2000))??[]) as CatRow[]));
  return applyCatalog(parts,rows,source,process.env.STORE_PARTNERS!=='off');
 }catch(e){console.error('[store-catalog] cards',String((e as Error)?.message??e));return parts;}
}
/** Which app is asking, when it is a version that tells riders about store commissions (older versions get no catalogue data). */
export const partnerSource=(req:Request):PartnerSource|null=>{const v=req.headers.get('x-bak-partner');return v==='web'||v==='ios'||v==='android'?v:null;};
