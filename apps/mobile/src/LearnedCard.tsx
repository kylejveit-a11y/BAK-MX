// Account: "What BAK has learned about you". Every note BAK keeps about how this rider rides and what they like, in
// their own words or typed in by them. The rider can remove any note or add one. Rules: shared/rider-learning.ts.
import React,{useCallback,useEffect,useState} from 'react';
import {Text,View} from 'react-native';
import {AREA_LABEL,INSIGHT_KINDS,KIND_LABEL,type InsightKind,type RiderInsight} from '../../../shared/rider-learning';
import {api} from './api';
import {Pressable} from './Touch';
import {Button,Copy,Field,Notice,PickChip,colors} from './ui';

const ASK:Record<InsightKind,string>={likes:'Something you like',dislikes:'Something you don’t',goal:'A goal',limit:'A limit',habit:'How you ride'};
const HINT:Record<InsightKind,string>={likes:'I like a plush fork even if it bottoms now and then',dislikes:'I hate a hard hit off the bottom',goal:'Move up to B class this season',limit:'I do my own top ends but not suspension',habit:'Sand track most weekends, woods in winter'};
export function LearnedCard(){
 const [list,setList]=useState<RiderInsight[]|null>(null),[kind,setKind]=useState<InsightKind>('likes'),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const load=useCallback(()=>{api<RiderInsight[]>('/api/rider-insights').then(setList).catch(e=>{setList([]);setNotice(e instanceof Error?e.message:'Could not load.');});},[]);
 useEffect(load,[load]);
 async function add(){if(busy||note.trim().length<8)return;setBusy(true);setNotice('');try{await api('/api/rider-insights','POST',{kind,area:'other',note:note.trim()});setNote('');load();}catch(e){setNotice(e instanceof Error?e.message:'That did not save. Try again.');}finally{setBusy(false);}}
 async function remove(id:string){if(busy)return;setBusy(true);setNotice('');try{await api('/api/rider-insights?id='+id,'DELETE');setList(l=>(l??[]).filter(x=>x.id!==id));}catch(e){setNotice(e instanceof Error?e.message:'That did not remove. Try again.');}finally{setBusy(false);}}
 return <View style={{gap:16}}>
  <Copy>BAK keeps short notes on what you like, what you don’t and how you ride, so its advice fits you. They come from what you tell it in Ask BAK, or you can add your own. Remove anything that’s wrong. BAK never keeps notes on health, age, family or where you live.</Copy>
  {list===null?<Copy>Loading…</Copy>:list.length===0?<Copy strong>Nothing yet. Ask BAK a few questions, or add a note below.</Copy>:
   <View>{list.map((i,n)=><View key={i.id} style={{flexDirection:'row',alignItems:'flex-start',gap:12,paddingVertical:12,borderTopWidth:n?1:0,borderTopColor:'#20242c'}}>
    <View style={{flex:1,gap:3}}><Text style={{color:colors.text,fontSize:15.5,lineHeight:21}}>{i.note}</Text><Text style={{color:colors.muted,fontSize:12.5}}>{KIND_LABEL[i.kind]}{i.area!=='other'?' · '+AREA_LABEL[i.area]:''}{i.source==='rider'?' · You wrote this':''}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel={'Remove note: '+i.note} disabled={busy} hitSlop={10} onPress={()=>void remove(i.id)}><Text style={{color:colors.muted,fontSize:14.5,fontWeight:'600'}}>Remove</Text></Pressable></View>)}</View>}
  <View style={{gap:10}}>
   <Text accessibilityRole="header" style={{color:colors.text,fontSize:16.5,fontWeight:'800'}}>Tell BAK something</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{INSIGHT_KINDS.map(k=><PickChip key={k} radio small label={ASK[k]} on={k===kind} onPress={()=>setKind(k)}/>)}</View>
   <Field label={ASK[kind]} editable={!busy} placeholder={HINT[kind]} value={note} onChangeText={v=>setNote(v.slice(0,200))} multiline maxLength={200} autoCapitalize="sentences"/>
   <Notice text={notice}/>
   <Button title={busy?'Saving…':'Add note'} disabled={busy||note.trim().length<8} onPress={()=>void add()}/>
  </View>
 </View>;
}
