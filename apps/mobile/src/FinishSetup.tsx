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
 const [facts,setFacts]=useState<SetupFacts|null>(null);
 useFocusEffect(useCallback(()=>{
  if(state.hidden)return;let live=true;
  api<SetupFacts>('/api/setup-progress?bike_id='+bike.id).then(f=>{if(live)setFacts(f);}).catch(()=>{});
  return()=>{live=false;};
 },[bike.id,state.hidden]));
 if(state.hidden||!facts)return null;
 const p=setupProgress(facts);
 if(p.complete)return null;
 return <Card>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Eyebrow>FINISH SETTING UP</Eyebrow>
   <Pressable accessibilityRole="button" accessibilityHint="Hides this list. Everything on it stays in Account and the Garage." hitSlop={10} onPress={()=>setState({hidden:true})}><Text style={{color:colors.muted,fontSize:14.5,fontWeight:'600'}}>Hide</Text></Pressable></View>
  <View style={{gap:8}}>
   <Text style={{color:colors.text,fontSize:17,fontWeight:'800'}}>{p.done} of {p.total} done</Text>
   <View accessible accessibilityRole="progressbar" accessibilityValue={{min:0,max:p.total,now:p.done}} style={{height:6,borderRadius:3,backgroundColor:'#20242c',overflow:'hidden'}}><View style={{width:`${Math.round(p.done/p.total*100)}%`,height:6,borderRadius:3,backgroundColor:colors.accent}}/></View>
  </View>
  <View>{p.left.map((it,i)=><Pressable key={it.id} haptic="tap" accessibilityRole="button" accessibilityLabel={it.title} accessibilityHint={it.detail} onPress={()=>onGo(it.id)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12,borderTopWidth:i?1:0,borderTopColor:'#20242c',opacity:pressed?0.7:1})}>
    <View style={{width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:'#3a414d'}}/>
    <View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>{it.title}</Text><Text style={{color:colors.muted,fontSize:13,lineHeight:18}}>{it.detail}</Text></View>
    <Icon name="chevronRight" size={16} color={colors.accent} weight={2.2}/></Pressable>)}</View>
 </Card>;
}
