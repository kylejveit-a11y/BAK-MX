// Ask BAK's two sheets (2026-12-05), so the message box can be one clean line:
//  - ChatMenuSheet, behind the + key: photo or clip, the handling questions, a guided job, race mode, tuning notes, new chat.
//  - ChatsSheet, behind "Chats": every saved chat for this bike by day, with search, New chat and delete.
import React,{useMemo,useState} from 'react';
import {Alert,Modal,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Pressable} from './Touch';
import {Icon,type IconName} from './Icon';
import {PageSheet} from './PageSheet';
import {Switch,MetalMark} from './ui';
import {colors,tint,DISPLAY} from './theme';
import {RaisedFace,raisedLift} from './Raised';
import {chatTopic} from '../../../shared/chat-topic';
import {groupChats} from '../../../shared/chat-followups';
import type {Conversation} from '../../../shared/types';

const SOFT='#9aa2ae';
export type ChatMenuItem={key:string;icon:IconName;title:string;detail?:string;onPress:()=>void;disabled?:boolean};

/** The + key's sheet. Rows close the sheet and run; race mode is a switch that stays open so the change is seen. */
export function ChatMenuSheet({visible,onClose,items,race,onRace}:{visible:boolean;onClose:()=>void;items:ChatMenuItem[];race:boolean;onRace:(on:boolean)=>void}){
 const insets=useSafeAreaInsets();
 return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
  <View style={{flex:1,justifyContent:'flex-end'}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{flex:1,backgroundColor:'rgba(0,0,0,0.6)'}}/>
   <View style={{backgroundColor:'#12151b',borderTopLeftRadius:24,borderTopRightRadius:24,borderTopWidth:1,borderColor:'#262b35',paddingTop:10,paddingBottom:Math.max(insets.bottom,12)+6,paddingHorizontal:14,gap:4}}>
    <View style={{alignSelf:'center',width:38,height:4,borderRadius:2,backgroundColor:'#3a404c',marginBottom:8}}/>
    {items.map((it,i)=><Pressable key={it.key} haptic="tap" accessibilityRole="button" accessibilityLabel={it.detail?`${it.title}. ${it.detail}`:it.title} accessibilityState={{disabled:!!it.disabled}} disabled={it.disabled} onPress={()=>{onClose();it.onPress();}}
     style={({pressed})=>({minHeight:58,flexDirection:'row',alignItems:'center',gap:14,paddingHorizontal:10,borderRadius:14,backgroundColor:pressed?'#1b2029':'transparent',opacity:it.disabled?0.4:1,borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.07)'})}>
     <View style={{width:38,height:38,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'#1a1f29'}}><Icon name={it.icon} size={20} color="#d5dbe6"/></View>
     <View style={{flex:1,gap:1}}><Text style={{color:colors.text,fontSize:16,fontWeight:'700'}}>{it.title}</Text>{!!it.detail&&<Text numberOfLines={1} style={{color:SOFT,fontSize:13}}>{it.detail}</Text>}</View>
    </Pressable>)}
    <View style={{minHeight:58,flexDirection:'row',alignItems:'center',gap:14,paddingHorizontal:10,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'rgba(255,255,255,0.07)'}}>
     <View style={{width:38,height:38,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:race?tint(0.2):'#1a1f29'}}><Icon name="bolt" size={20} color={race?colors.accent:'#d5dbe6'}/></View>
     <View style={{flex:1,gap:1}}><Text style={{color:colors.text,fontSize:16,fontWeight:'700'}}>Race mode</Text><Text numberOfLines={1} style={{color:SOFT,fontSize:13}}>Short answers: the one change to make</Text></View>
     <Switch value={race} onValueChange={onRace} accessibilityLabel="Race mode: short, fast answers"/>
    </View>
   </View>
  </View>
 </Modal>;
}

/** Saved chats for this bike. Tapping one opens it; the ⋯ on a row deletes it after a yes. */
export function ChatsSheet({visible,onClose,chats,current,bikeLabel,onOpen,onNew,onDelete}:{visible:boolean;onClose:()=>void;chats:Conversation[];current:string;bikeLabel:string;onOpen:(id:string)=>void;onNew:()=>void;onDelete:(id:string)=>void}){
 const insets=useSafeAreaInsets(),[find,setFind]=useState('');
 const groups=useMemo(()=>{const q=find.trim().toLowerCase();return groupChats(q?chats.filter(c=>`${c.title} ${chatTopic(c.title,c.mode)}`.toLowerCase().includes(q)):chats);},[chats,find]);
 const close=()=>{setFind('');onClose();};
 const confirmDelete=(c:Conversation)=>Alert.alert('Delete this chat?',`“${c.title}” and its answers are removed for good. Notes you saved to the bike stay.`,[{text:'Cancel',style:'cancel'},{text:'Delete chat',style:'destructive',onPress:()=>onDelete(c.id)}]);
 return <PageSheet visible={visible} animationType="slide" onRequestClose={close}>
  <View style={{flex:1,backgroundColor:colors.bg}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingTop:18,paddingBottom:6}}>
    <View style={{gap:8}}><Text accessibilityRole="header" style={{color:colors.text,fontSize:26,...DISPLAY,letterSpacing:-0.4}}>Chats</Text><View style={{flexDirection:'row',gap:4}}><MetalMark width={26}/><MetalMark width={8} dim/></View></View>
    <Pressable accessibilityRole="button" hitSlop={12} onPress={close}><Text style={{color:colors.accent,fontSize:16,fontWeight:'800'}}>Done</Text></Pressable>
   </View>
   <Text numberOfLines={1} style={{color:SOFT,fontSize:13.5,paddingHorizontal:20,paddingBottom:12}}>{bikeLabel}</Text>
   <View style={{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:20,paddingBottom:10}}>
    <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,height:44,borderRadius:14,paddingHorizontal:12,backgroundColor:'#12151b',borderWidth:1,borderColor:'#232833'}}>
     <Icon name="search" size={17} color={SOFT}/>
     <TextInput value={find} onChangeText={setFind} placeholder="Search chats" placeholderTextColor="#7d8593" autoCorrect={false} returnKeyType="search" accessibilityLabel="Search chats" selectionColor={colors.accent} style={{flex:1,color:colors.text,fontSize:15.5,paddingVertical:0}}/>
    </View>
    <Pressable haptic="press" accessibilityRole="button" accessibilityLabel="New chat" onPress={()=>{close();onNew();}} style={({pressed})=>[{height:44,paddingHorizontal:16,borderRadius:14,flexDirection:'row',alignItems:'center',gap:8},raisedLift,pressed&&{transform:[{translateY:1}]}]}>
     {({pressed})=><><RaisedFace radius={14} pressed={pressed} tint="blue"/><Icon name="compose" size={17} color="#fff"/><Text style={{color:'#fff',fontSize:15,fontWeight:'800'}}>New</Text></>}</Pressable>
   </View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:20,paddingBottom:Math.max(insets.bottom,16)+20}}>
    {!groups.length&&<Text style={{color:SOFT,fontSize:15,lineHeight:22,paddingTop:24}}>{find.trim()?'No chat matches that. Try a different word.':'No saved chats for this bike yet. Ask BAK something and it shows up here.'}</Text>}
    {groups.map(g=><View key={g.label} style={{paddingTop:16}}>
     <Text accessibilityRole="header" style={{color:'#8b93a0',fontSize:12.5,fontWeight:'700',letterSpacing:0.4,paddingBottom:4}}>{g.label}</Text>
     {g.chats.map((c,i)=>{const on=c.id===current;return <View key={c.id} style={{flexDirection:'row',alignItems:'center',borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.08)'}}>
      <Pressable haptic="select" accessibilityRole="button" accessibilityState={{selected:on}} accessibilityLabel={`${chatTopic(c.title,c.mode)}. ${c.title}${on?'. Open now':''}`} onPress={()=>{close();if(!on)onOpen(c.id);}} style={({pressed})=>({flex:1,minHeight:58,justifyContent:'center',gap:2,paddingVertical:8,opacity:pressed?0.65:1})}>
       <Text numberOfLines={1} style={{color:on?colors.accent:'#a9c6f7',fontSize:12.5,fontWeight:'800'}}>{chatTopic(c.title,c.mode)}{on?' · open now':''}</Text>
       <Text numberOfLines={1} style={{color:colors.text,fontSize:16,fontWeight:on?'700':'500'}}>{c.title}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`More for ${c.title}`} hitSlop={10} onPress={()=>confirmDelete(c)} style={({pressed})=>({width:40,height:44,alignItems:'center',justifyContent:'center',opacity:pressed?0.5:1})}><Icon name="more" size={20} color="#7f8794"/></Pressable>
     </View>;})}
    </View>)}
   </ScrollView>
  </View>
 </PageSheet>;
}
