// Follow-up questions offered under BAK's newest answer (2026-12-05). They fill the message box so the rider can edit or send;
// nothing is sent, and no question is spent, by tapping one. Pure, so the choice is tested.
type Answer={kind?:string;setup_changes?:unknown[];unknowns?:unknown[];hypotheses?:unknown[]};
export function followUps(r:Answer|null|undefined):string[]{
 if(!r)return [];
 // A setup answer already asks "Tried it? How did it ride?" on its own card: offer what that card does not.
 if(r.setup_changes?.length)return ['Why that change first?','What if it makes it worse?'];
 if(r.unknowns?.length)return ['What should I check first?','Explain it simpler'];
 if(r.hypotheses?.length)return ['Which is most likely?','What should I check first?','Explain it simpler'];
 return ['Explain it simpler','What if that doesn’t fix it?','What parts would I need?'];
}
/** How many kinds of background an answer carries (causes, open questions, published values, sources, confidence). */
export function detailCount(r:{hypotheses?:unknown[];unknowns?:unknown[];specifications?:unknown[];references?:unknown[];claims?:unknown[]}|null|undefined):number{
 if(!r)return 0;
 return [r.hypotheses,r.unknowns,r.specifications,r.references,r.claims].filter(x=>!!x?.length).length;
}
/** Saved chats in the groups the Chats sheet shows, newest first: Today, Yesterday, This week, Earlier. Empty groups are left out. */
export function groupChats<T extends {updated_at:string}>(chats:T[],now=new Date()):{label:string;chats:T[]}[]{
 const day=(d:Date)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime(),today=day(now),DAY=86400000;
 const groups:[string,T[]][]=[['Today',[]],['Yesterday',[]],['This week',[]],['Earlier',[]]];
 for(const c of [...chats].sort((a,b)=>b.updated_at.localeCompare(a.updated_at))){
  const t=new Date(c.updated_at),age=Number.isNaN(t.getTime())?Infinity:Math.round((today-day(t))/DAY);
  groups[age<=0?0:age===1?1:age<7?2:3][1].push(c);
 }
 return groups.filter(g=>g[1].length).map(([label,list])=>({label,chats:list}));
}
