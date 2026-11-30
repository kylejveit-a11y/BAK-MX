// Account: "What BAK has learned about you". Every note BAK keeps about how this rider rides and what they like. The rider
// can remove any note or add one. Rules: shared/rider-learning.ts.
import {useEffect,useState} from 'react';
import {api} from './client';
import {AREA_LABEL,INSIGHT_KINDS,KIND_LABEL,type InsightKind,type RiderInsight} from '../shared/rider-learning';
import './finish-setup.css';

const ASK:Record<InsightKind,string>={likes:'Something you like',dislikes:'Something you don’t',goal:'A goal',limit:'A limit',habit:'How you ride'};
const HINT:Record<InsightKind,string>={likes:'I like a plush fork even if it bottoms now and then',dislikes:'I hate a hard hit off the bottom',goal:'Move up to B class this season',limit:'I do my own top ends but not suspension',habit:'Sand track most weekends, woods in winter'};
export function Learned(){
 const [list,setList]=useState<RiderInsight[]|null>(null),[kind,setKind]=useState<InsightKind>('likes'),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=()=>{api<RiderInsight[]>('/rider-insights').then(setList).catch(e=>{setList([]);setError(e instanceof Error?e.message:'Could not load.');});};
 useEffect(load,[]);
 async function add(){if(busy||note.trim().length<8)return;setBusy(true);setError('');try{await api('/rider-insights','POST',{kind,area:'other',note:note.trim()});setNote('');load();}catch(e){setError(e instanceof Error?e.message:'That did not save. Try again.');}finally{setBusy(false);}}
 async function remove(id:string){if(busy)return;setBusy(true);setError('');try{await api('/rider-insights?id='+id,'DELETE');setList(l=>(l??[]).filter(x=>x.id!==id));}catch(e){setError(e instanceof Error?e.message:'That did not remove. Try again.');}finally{setBusy(false);}}
 return <div className="learned">
  <p className="subtle">BAK keeps short notes on what you like, what you don’t and how you ride, so its advice fits you. They come from what you tell it in Ask BAK, or you can add your own. Remove anything that’s wrong. BAK never keeps notes on health, age, family or where you live.</p>
  {list===null?<p className="subtle">Loading…</p>:list.length===0?<p><b>Nothing yet.</b> Ask BAK a few questions, or add a note below.</p>:
   <ul className="learned-list">{list.map(i=><li key={i.id}><span className="fs-text"><b>{i.note}</b><span>{KIND_LABEL[i.kind]}{i.area!=='other'?' · '+AREA_LABEL[i.area]:''}{i.source==='rider'?' · You wrote this':''}</span></span><button className="text-button" disabled={busy} onClick={()=>void remove(i.id)} aria-label={'Remove note: '+i.note}>Remove</button></li>)}</ul>}
  <div className="learned-add"><label>Tell BAK something<select value={kind} disabled={busy} onChange={e=>setKind(e.target.value as InsightKind)}>{INSIGHT_KINDS.map(k=><option key={k} value={k}>{ASK[k]}</option>)}</select></label>
   <label>{ASK[kind]}<textarea value={note} disabled={busy} maxLength={200} rows={2} placeholder={HINT[kind]} onChange={e=>setNote(e.target.value)}/></label>
   {error&&<div className="error" role="alert">{error}</div>}
   <div><button className="button" disabled={busy||note.trim().length<8} onClick={()=>void add()}>{busy?'Saving…':'Add note'}</button></div></div>
 </div>;
}
