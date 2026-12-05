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
