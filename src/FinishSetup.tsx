// Home: "Finish setting up". What this rider has not filled in yet (profile, photos, first post), each row a link to the
// page that fixes it. Gone once everything is done or the rider hides it. The list is shared/setup-progress.ts.
import {useEffect,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {api} from './client';
import {setupProgress,type SetupFacts,type SetupItemId} from '../shared/setup-progress';
import './finish-setup.css';

const key=(account:string)=>'bak-finish-setup-v1:'+account;
const hiddenFor=(account:string)=>{try{return localStorage.getItem(key(account))==='hidden';}catch{return false;}};

export function FinishSetup({account,bikeId,onGo}:{account:string;bikeId:string;onGo:(id:SetupItemId)=>void}){
 const [hidden,setHidden]=useState(()=>hiddenFor(account)),[facts,setFacts]=useState<SetupFacts|null>(null);
 useEffect(()=>{if(hidden)return;let live=true;api<SetupFacts>('/setup-progress?bike_id='+bikeId).then(f=>{if(live)setFacts(f);}).catch(()=>{});return()=>{live=false;};},[bikeId,hidden]);
 if(hidden||!facts)return null;
 const p=setupProgress(facts);
 if(p.complete)return null;
 return <section className="panel fs-card" aria-label="Finish setting up">
  <div className="fs-head"><div><span className="eyebrow">Finish setting up</span><h2>{p.done} of {p.total} done</h2></div>
   <button className="text-button" onClick={()=>{try{localStorage.setItem(key(account),'hidden');}catch{}setHidden(true);}}>Hide</button></div>
  <div className="fs-bar" role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.done}><span style={{width:Math.round(p.done/p.total*100)+'%'}}/></div>
  <ul className="fs-list">{p.left.map(it=><li key={it.id}><button onClick={()=>onGo(it.id)}><span className="fs-dot" aria-hidden="true"/><span className="fs-text"><b>{it.title}</b><span>{it.detail}</span></span><ArrowRight size={16} aria-hidden="true"/></button></li>)}</ul>
 </section>;
}
