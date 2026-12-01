/** Stores BAK MX has a partner agreement with. A link to one of them goes through the store's own tracking address,
 *  which lands the rider on exactly the same page; the store then knows the visit came from BAK MX. Every screen that
 *  shows such a link also shows PARTNER_NOTE, so the rider is told plainly. Stores not listed here are linked directly.
 *  The list below is what each app ships with. The server's copy (GET /api/partners) replaces it when it loads, so a
 *  programme that ends can be switched back to plain links without an app update. */
export type Partner={/** the store's own site, without www */host:string;/** the partner address its links go through */via:string};
export const DEFAULT_PARTNERS:Partner[]=[{host:'motosport.com',via:'https://motosport.sjv.io/R0M9G9'}];
/** Where the tap came from, shown in the partner report. */
export type PartnerSource='web'|'ios'|'android';
let partners:Partner[]=DEFAULT_PARTNERS;
const clean=(list:unknown):Partner[]=>Array.isArray(list)?list.filter((p):p is Partner=>!!p&&typeof p.host==='string'&&/^[a-z0-9.-]+\.[a-z]{2,}$/.test(p.host)&&typeof p.via==='string'&&/^https:\/\/[a-z0-9.-]+\/[\w-]+$/i.test(p.via)).slice(0,20):[];
/** Use the server's list. Anything malformed is dropped; an empty list means plain links everywhere. */
export function setPartners(list:unknown){partners=clean(list);}
const viaHost=(url:string)=>{try{const h=new URL(url).host;return partners.some(p=>new URL(p.via).host===h);}catch{return false;}};
/** The same page, reached through the partner address when the store is a partner. Anything else comes back unchanged. */
export function partnerUrl(url:string,source?:PartnerSource):string{
 let u:URL;try{u=new URL(url);}catch{return url;}
 if(u.protocol!=='https:')return url;
 const host=u.host.replace(/^www\./i,'').toLowerCase(),p=partners.find(x=>x.host===host);
 return p?`${p.via}?${source?`subId1=${source}&`:''}u=${encodeURIComponent(url)}`:url;
}
export const isPartnerUrl=viaHost;
/** Shown wherever a partner link is on screen. */
export const PARTNER_NOTE='BAK MX may earn a commission if you buy through a store link. You pay the same price.';
