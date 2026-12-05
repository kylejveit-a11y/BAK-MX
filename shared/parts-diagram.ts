// The exploded-diagram parts list (2026-12-05): which reference numbers a section has, which rows a tapped number shows, and
// the one-line words for a row. Pure, so it is tested without the app. The diagram itself is a flat picture with no tap
// positions on file, so the rider taps the number they see on it from a strip under the picture.
export type DiagramRow={id:number;callout:string;part_number:string|null;description:string;quantity_raw:string;remarks:string;
 /** set by the server only when the partner store lists this exact part number */
 store?:{store:string;url:string;how:'listing'|'search';price?:number;in_stock?:boolean;was?:number}};
/** A reference as printed on the diagram. Some lists carry two ("140 / 37A"): the last one is the diagram's own. */
export const diagramRef=(callout:string)=>{const parts=callout.split('/').map(x=>x.trim()).filter(Boolean);return parts[parts.length-1]??'';};
/** Every reference in the section, once each, in the list's own order. */
export function diagramRefs(rows:Pick<DiagramRow,'callout'>[]):string[]{
 const out:string[]=[];for(const r of rows){const ref=diagramRef(r.callout);if(ref&&!out.includes(ref))out.push(ref);}return out;
}
/** The rows a tapped reference shows; everything when nothing is picked. */
export const rowsForRef=<T extends Pick<DiagramRow,'callout'>>(rows:T[],ref:string):T[]=>ref?rows.filter(r=>diagramRef(r.callout)===ref):rows;
/** Maker shorthand in capitals ("BOLT-FLANGED,6X20") in ordinary case for the one-line row. */
export function rowName(description:string):string{
 const t=description.trim();if(!t||t!==t.toUpperCase()||!/[A-Z]/.test(t))return t;
 return t.toLowerCase().replace(/(^|[\s,(\-\/])([a-z])/g,(_,a,b)=>a+b.toUpperCase()).replace(/\bRr\b\.?/g,'Rear').replace(/\bFr\b\.?/g,'Front').replace(/\bAssy\b/g,'Assembly').replace(/,(?=\S)/g,', ');
}
/** "Qty 2 · remark" for the opened row; a zero or blank quantity says nothing. */
export const rowDetail=(r:Pick<DiagramRow,'quantity_raw'|'remarks'>)=>[r.quantity_raw&&r.quantity_raw!=='0'?`Qty ${r.quantity_raw}`:'',r.remarks].filter(Boolean).join(' · ');
