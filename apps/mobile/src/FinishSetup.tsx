// Home: "Finish setting up". A short list of what this rider has not filled in yet (profile, photos, first post), each row
// one tap from the place that fixes it. Checked each time Home comes into view; gone once everything is done or the rider
// hides it. The list itself is shared/setup-progress.ts.
import React,{useCallback,useState} from 'react';
import {Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {Bike} from '../../../shared/types';
import {setupProgress,type SetupFacts,type SetupItemId} from '../../../shared/setup-progress';
import {api} from './api';
import {useProgress} from './localProgress';
import {Pressable} from './Touch';
import {Card,Eyebrow,colors} from './ui';
import {Icon} from './Icon';

export function FinishSetupCard({account,bike,onGo}:{account:string;bike:Bike;onGo:(id:SetupItemId)=>void}){
 const [state,setState]=useProgress(account,'finish-setup-v1',{hidden:false});
 const [facts,setFacts]=useState<SetupFacts|null>(null),[open,setOpen]=useState(false);
 useFocusEffect(useCallback(()=>{
  if(state.hidden)return;let live=true;
  api<SetupFacts>('/api/setup-progress?bike_id='+bike.id).then(f=>{if(live)setFacts(f);}).catch(()=>{});
  return()=>{live=false;};
 },[bike.id,state.hidden]));
 if(state.hidden||!facts)return null;
 const p=setupProgress(facts);
 if(p.complete)return null;
 return <Card>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} accessibilityLabel={`Finish setting up. ${p.done} of ${p.total} done. Next: ${p.left[0].title}`} onPress={()=>setOpen(!open)} style={({pressed})=>({gap:8,opacity:pressed?0.8:1})}>
   <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Eyebrow>FINISH SETTING UP</Eyebrow><Text style={{color:colors.accent,fontSize:14,fontWeight:'700'}}>{open?'Close':'Open'}</Text></View>
   <Text style={{color:colors.text,fontSize:16.5,fontWeight:'800'}}>{p.done} of {p.total} done{open?'':' · Next: '+p.left[0].title}</Text>
   <View accessible accessibilityRole="progressbar" accessibilityValue={{min:0,max:p.total,now:p.done}} style={{height:6,borderRadius:3,backgroundColor:'#20242c',overflow:'hidden'}}><View style={{width:`${Math.round(p.done/p.total*100)}%`,height:6,borderRadius:3,backgroundColor:colors.accent}}/></View>
  </Pressable>
  {open&&<View>{p.left.map((it,i)=><Pressable key={it.id} haptic="tap" accessibilityRole="button" accessibilityLabel={it.title} accessibilityHint={it.detail} onPress={()=>onGo(it.id)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12,borderTopWidth:i?1:0,borderTopColor:'#20242c',opacity:pressed?0.7:1})}>
    <View style={{width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:'#3a414d'}}/>
    <View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>{it.title}</Text><Text style={{color:colors.muted,fontSize:13,lineHeight:18}}>{it.detail}</Text></View>
    <Icon name="chevronRight" size={16} color={colors.accent} weight={2.2}/></Pressable>)}
   <Pressable accessibilityRole="button" accessibilityHint="Hides this list for good. Everything on it stays in Account and the Garage." hitSlop={10} onPress={()=>setState({hidden:true})} style={{alignSelf:'flex-start',paddingTop:10}}><Text style={{color:colors.muted,fontSize:14,fontWeight:'600'}}>Don’t show this again</Text></Pressable></View>}
 </Card>;
}
