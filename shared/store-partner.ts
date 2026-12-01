/** Stores BAK MX has a partner agreement with. A link to one of them goes through the store's own tracking address,
 *  which lands the rider on exactly the same page; the store then knows the visit came from BAK MX. Every screen that
 *  shows such a link also shows PARTNER_NOTE, so the rider is told plainly. Stores not listed here are linked directly. */
const PARTNERS:{host:RegExp;via:string}[]=[
 {host:/^(www\.)?motosport\.com$/i,via:'https://motosport.sjv.io/R0M9G9'},
];
const VIA_HOSTS=new Set(PARTNERS.map(p=>new URL(p.via).host));
/** The same page, reached through the partner address when the store is a partner. Anything else comes back unchanged. */
export function partnerUrl(url:string):string{
 let u:URL;try{u=new URL(url);}catch{return url;}
 if(u.protocol!=='https:')return url;
 const p=PARTNERS.find(x=>x.host.test(u.host));
 return p?`${p.via}?u=${encodeURIComponent(url)}`:url;
}
export const isPartnerUrl=(url:string)=>{try{return VIA_HOSTS.has(new URL(url).host);}catch{return false;}};
/** Shown wherever a partner link is on screen. */
export const PARTNER_NOTE='BAK MX may earn a commission if you buy through a store link. You pay the same price.';
