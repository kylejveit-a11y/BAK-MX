/** MotoSport's product catalogue, read through the partner network's own data connection (approved under the partner
 *  agreement, which licenses the catalogue's pictures and links for advertising its products). Read-only: the access
 *  token is limited to the catalogue paths. The account id and token live in the server's settings and are never
 *  returned, logged or sent to a rider. */
import {z} from 'zod';
import {HttpError,readJson} from './validation.ts';
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
import {evalToken} from './eval-access.ts';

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
const probe=z.object({op:z.enum(['catalogs','catalog','items','search']),catalog_id:z.string().regex(/^\d{1,12}$/).optional(),query:z.string().max(300).optional(),page:z.number().int().min(1).max(100000).optional(),page_size:z.number().int().min(1).max(100).optional(),after:z.string().max(300).optional()}).strict();
export async function handleEvalCatalog(req:Request):Promise<Response>{
 await evalToken(req);
 const p=probe.parse(await readJson(req));
 if(p.op==='catalogs')return json(safe(await catalogGet('/Catalogs')));
 if(p.op==='search')return json(safe(await catalogGet('/Catalogs/ItemSearch',{Query:p.query,Page:p.page,PageSize:p.page_size??20})));
 if(!p.catalog_id)throw new HttpError(400,'catalog_id is needed');
 if(p.op==='catalog')return json(safe(await catalogGet(`/Catalogs/${p.catalog_id}`)));
 return json(safe(await catalogGet(`/Catalogs/${p.catalog_id}/Items`,{Query:p.query,Page:p.page,PageSize:p.page_size??20,AfterId:p.after})));
}
