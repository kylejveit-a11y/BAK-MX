// Home: a one-time question for riders whose bikes were added before new bikes became public by default. Their bikes stay
// private until they answer; either answer closes it for good (the server remembers).
import {useEffect,useState} from 'react';
import {api} from './client';
import './finish-setup.css';

type NoticeData={show:boolean;bikes:string[]};
export function SharingNotice({onChanged}:{onChanged:()=>void}){
 const [data,setData]=useState<NoticeData|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState<''|'public'|'private'>('');
 useEffect(()=>{let live=true;api<NoticeData>('/sharing-notice').then(d=>{if(live)setData(d);}).catch(()=>{});return()=>{live=false;};},[]);
 async function answer(choice:'public'|'private'){if(busy)return;setBusy(true);setError('');try{await api('/sharing-notice','POST',{choice});setDone(choice);if(choice==='public')onChanged();}catch(e){setError(e instanceof Error?e.message:'That did not save. Try again.');}finally{setBusy(false);}}
 if(!data?.show||done==='private')return null;
 const many=data.bikes.length>1;
 if(done==='public')return <section className="panel fs-card" role="status"><span className="eyebrow">Your profile</span><p>Done. Your {many?'bikes show':'bike shows'} on your profile. Turn any bike off in the Garage under Photos.</p></section>;
 return <section className="panel fs-card" aria-label="Show your bike on your profile">
  <div><span className="eyebrow">Your profile</span><h2 className="fs-title">Show your {many?'bikes':'bike'} on your profile?</h2></div>
  <p>New bikes on BAK MX now show on the rider’s profile, so other riders can see what you ride. {many?'Yours were':'Yours was'} added before that, so {many?'they are':'it is'} still private:</p>
  <ul className="fs-bikes">{data.bikes.map((b,i)=><li key={i}>{b}</li>)}</ul>
  <p className="subtle">Riders would see the bike, its nickname and its parts list. Never your settings, notes, engine hours or weight, and no photos unless you pick them. You can change this for any bike in the Garage.</p>
  {error&&<div className="error" role="alert">{error}</div>}
  <div className="fs-actions"><button className="button" disabled={busy} onClick={()=>void answer('public')}>{busy?'Saving…':many?'Show my bikes':'Show my bike'}</button><button className="button secondary" disabled={busy} onClick={()=>void answer('private')}>{many?'Keep them private':'Keep it private'}</button></div>
 </section>;
}
