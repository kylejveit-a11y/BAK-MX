/** MotoSport's product catalogue, read through the partner network's own data connection (approved under the partner
 *  agreement, which licenses the catalogue's pictures and links for advertising its products). Read-only: the access
 *  token is limited to the catalogue paths. The account id and token live in the server's settings and are never
 *  returned, logged or sent to a rider. */
import {z} from 'zod';
import {HttpError,readJson} from './validation.ts';
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
import {evalToken} from './eval-access.ts';
import {adminDb,checked} from './database.ts';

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
const probe=z.object({op:z.enum(['catalogs','catalog','items','search','sync','status']),catalog_id:z.string().regex(/^\d{1,12}$/).optional(),query:z.string().max(300).optional(),page:z.number().int().min(1).max(100000).optional(),page_size:z.number().int().min(1).max(100).optional(),after:z.string().max(300).optional()}).strict();
export async function handleEvalCatalog(req:Request):Promise<Response>{
 await evalToken(req);
 const p=probe.parse(await readJson(req));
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
export function catalogRow(i:Item,seen:string){
 const sku=String(i.CatalogItemId??'').trim(),name=String(i.Name??'').trim(),url=String(i.Url??'').trim();
 if(!sku||!name||!HTTPS.test(url)||sku.length>80)return null;
 const mpn=String(i.Mpn??'').trim().slice(0,80),image=String(i.ImageUrl??'').trim();
 return {store:STORE,sku,parent_sku:String(i.ParentSku??'').trim().slice(0,80),name:name.slice(0,300),mpn,mpn_key:mpnKey(mpn),image_url:HTTPS.test(image)?image:'',price:money(i.CurrentPrice),list_price:money(i.OriginalPrice),in_stock:i.StockAvailability==='InStock',url,category:String(i.Category??'').slice(0,80),subcategory:String(i.SubCategory??'').slice(0,80),seen_at:seen};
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
