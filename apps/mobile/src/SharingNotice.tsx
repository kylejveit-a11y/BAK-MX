// Home: a one-time question for riders whose bikes were added before new bikes became public by default. Their bikes stay
// private until they answer here; either answer closes it for good (the server remembers).
import React,{useCallback,useState} from 'react';
import {Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {api} from './api';
import {Button,Card,Eyebrow,Notice,colors} from './ui';

type NoticeData={show:boolean;bikes:string[]};
export function SharingNoticeCard({onChanged}:{onChanged:()=>void}){
 const [data,setData]=useState<NoticeData|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState<''|'public'|'private'>('');
 useFocusEffect(useCallback(()=>{if(done)return;let live=true;api<NoticeData>('/api/sharing-notice').then(d=>{if(live)setData(d);}).catch(()=>{});return()=>{live=false;};},[done]));
 async function answer(choice:'public'|'private'){if(busy)return;setBusy(true);setError('');try{await api('/api/sharing-notice','POST',{choice});setDone(choice);if(choice==='public')onChanged();}catch(e){setError(e instanceof Error?e.message:'That did not save. Try again.');}finally{setBusy(false);}}
 if(done==='public')return <Card><Eyebrow>YOUR PROFILE</Eyebrow><Text style={{color:colors.text,fontSize:15.5,lineHeight:22}}>Done. Your {data&&data.bikes.length>1?'bikes show':'bike shows'} on your profile. Turn any bike off in the Garage under Photos.</Text></Card>;
 if(done||!data?.show)return null;
 const many=data.bikes.length>1;
 return <Card>
  <Eyebrow>YOUR PROFILE</Eyebrow>
  <Text accessibilityRole="header" style={{color:colors.text,fontSize:19,fontWeight:'800',lineHeight:25}}>Show your {many?'bikes':'bike'} on your profile?</Text>
  <Text style={{color:colors.text,fontSize:15,lineHeight:22}}>New bikes on BAK MX now show on the rider’s profile, so other riders can see what you ride. {many?'Yours were':'Yours was'} added before that, so {many?'they are':'it is'} still private:</Text>
  <View style={{gap:4}}>{data.bikes.map((b,i)=><Text key={i} style={{color:colors.text,fontSize:15,fontWeight:'700'}}>{b}</Text>)}</View>
  <Text style={{color:colors.muted,fontSize:13.5,lineHeight:20}}>Riders would see the bike, its nickname and its parts list. Never your settings, notes, engine hours or weight, and no photos unless you pick them. You can change this for any bike in the Garage.</Text>
  <Notice text={error}/>
  <Button title={busy?'Saving…':many?'Show my bikes':'Show my bike'} disabled={busy} onPress={()=>void answer('public')}/>
  <Button secondary title={many?'Keep them private':'Keep it private'} disabled={busy} onPress={()=>void answer('private')}/>
 </Card>;
}
