// The quieter Ask BAK answer (2026-12-05): the background to an answer (possible causes, what BAK still needs, published
// values, sources, how sure) is one "Details" key that opens a sheet, instead of up to five rows stacked under every answer;
// BAK shows it is working inside the conversation; and the newest answer offers a few follow-up questions.
import React,{useEffect,useRef,useState} from 'react';
import {Animated,Easing,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Pressable} from './Touch';
import {Icon} from './Icon';
import {PageSheet} from './PageSheet';
import {colors,motion} from './theme';

/** Three dots that breathe while BAK works. Still dots when the rider has turned motion down. */
export function ThinkingDots(){
 const v=useRef([0,1,2].map(()=>new Animated.Value(0.35))).current;
 useEffect(()=>{if(motion.reduced)return;
  const loops=v.map((x,i)=>Animated.loop(Animated.sequence([Animated.delay(i*160),Animated.timing(x,{toValue:1,duration:380,easing:Easing.out(Easing.quad),useNativeDriver:true}),Animated.timing(x,{toValue:0.35,duration:380,easing:Easing.in(Easing.quad),useNativeDriver:true}),Animated.delay((2-i)*160)])));
  loops.forEach(l=>l.start());return()=>loops.forEach(l=>l.stop());},[v]);
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{flexDirection:'row',alignItems:'center',gap:4}}>{v.map((x,i)=><Animated.View key={i} style={{width:5,height:5,borderRadius:3,backgroundColor:colors.accent,opacity:x}}/>)}</View>;
}

/** One group inside the details sheet. */
export function DetailSection({title,children}:{title:string;children:React.ReactNode}){
 return <View style={{gap:10,paddingVertical:16,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'rgba(255,255,255,0.1)'}}>
  <Text accessibilityRole="header" style={{color:colors.text,fontSize:16.5,fontWeight:'800'}}>{title}</Text>{children}</View>;
}

/** The "Details" key in an answer's action row, and the sheet it opens. */
export function AnswerDetails({count,children}:{count:number;children:React.ReactNode}){
 const [open,setOpen]=useState(false);const insets=useSafeAreaInsets();
 if(!count)return null;
 return <>
  <Pressable haptic="tap" accessibilityRole="button" accessibilityLabel="Details behind this answer" accessibilityHint="Possible causes, the published values used, sources and how sure BAK is" onPress={()=>setOpen(true)}
   style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,height:34,paddingHorizontal:12,borderRadius:17,borderWidth:1,borderColor:'#2a2f39',backgroundColor:'rgba(255,255,255,0.03)',opacity:pressed?0.6:1})}>
   <Text style={{color:'#c9cfd9',fontSize:13.5,fontWeight:'600'}}>Details</Text><Icon name="chevronRight" size={13} color="#8f97a4"/></Pressable>
  <PageSheet visible={open} animationType="slide" onRequestClose={()=>setOpen(false)}>
   <View style={{flex:1,backgroundColor:colors.bg}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingTop:18,paddingBottom:12}}>
     <Text accessibilityRole="header" style={{color:colors.text,fontSize:20,fontWeight:'800',letterSpacing:-0.3}}>Behind this answer</Text>
     <Pressable accessibilityRole="button" hitSlop={12} onPress={()=>setOpen(false)}><Text style={{color:colors.accent,fontSize:16,fontWeight:'800'}}>Done</Text></Pressable></View>
    <ScrollView contentContainerStyle={{paddingHorizontal:20,paddingBottom:Math.max(insets.bottom,16)+16}}>{children}</ScrollView>
   </View>
  </PageSheet>
 </>;
}

/** Follow-up questions under the newest answer. Tapping one puts it in the message box. */
export function FollowUps({items,onPick}:{items:string[];onPick:(text:string)=>void}){
 if(!items.length)return null;
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8,paddingRight:8}}>
  {items.map(t=><Pressable key={t} haptic="select" accessibilityRole="button" accessibilityLabel={`Ask: ${t}`} accessibilityHint="Puts this in the message box" onPress={()=>onPick(t)}
   style={({pressed})=>({height:36,paddingHorizontal:14,borderRadius:18,justifyContent:'center',backgroundColor:pressed?'#20242c':'#15181e',borderWidth:1,borderColor:'#2a2f39'})}>
   <Text style={{color:'#dfe3ea',fontSize:14,fontWeight:'600'}}>{t}</Text></Pressable>)}
 </ScrollView>;
}
