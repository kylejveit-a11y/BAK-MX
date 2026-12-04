import * as Application from 'expo-application';
import React from 'react';
import {Platform,Text,View,Pressable} from 'react-native';
import {api} from './api';
import {readProgress,writeProgress} from './localProgress';

/* When the app hits an error it can't recover from, iOS and Android close it and Apple's or Google's report has no error text.
   This keeps the text on the phone at that moment and sends it with the rider's next sign-in as a bug report, so it can be
   fixed. Only the error and where in the code it happened: nothing the rider typed. */
type Note={message:string;stack:string;at:string;version:string};
const KEY='crash-note';
type Handler=(error:unknown,isFatal?:boolean)=>void;
type Utils={getGlobalHandler:()=>Handler;setGlobalHandler:(h:Handler)=>void};

const versionText=()=>`${Application.nativeApplicationVersion??''} (${Application.nativeBuildVersion??''}) ${Platform.OS} ${Platform.Version}`;
function keep(error:unknown,componentStack?:string|null){
 try{const e=error as {message?:unknown;stack?:unknown}|null;
  writeProgress<Note>('device',KEY,{message:String(e?.message??error).slice(0,600),stack:((componentStack?'Screen:'+componentStack.slice(0,900)+'\n':'')+String(e?.stack??'')).slice(0,2800),at:new Date().toISOString(),version:versionText()});}catch{}
}

/** Catches an error while a screen is being drawn: keeps the text, sends it, and shows a way back instead of closing the app. */
export class ScreenGuard extends React.Component<{children:React.ReactNode},{failed:boolean;detail:string}>{
 state={failed:false,detail:''};
 static getDerivedStateFromError(error:unknown){return {failed:true,detail:String((error as {message?:unknown}|null)?.message??error).slice(0,300)};}
 componentDidCatch(error:unknown,info:{componentStack?:string|null}){keep(error,info?.componentStack);void sendCrashNote();}
 render(){
  if(!this.state.failed)return this.props.children;
  return <View style={{flex:1,backgroundColor:'#0b0c0f',alignItems:'center',justifyContent:'center',padding:28,gap:14}}>
   <Text style={{color:'#f2f4f7',fontSize:19,fontWeight:'800',textAlign:'center'}}>That screen hit a problem</Text>
   <Text style={{color:'#adb5c1',fontSize:15,lineHeight:21,textAlign:'center'}}>Nothing you saved was lost. The error has been sent to BAK so it can be fixed.</Text>
   <Pressable accessibilityRole="button" onPress={()=>this.setState({failed:false,detail:''})} style={({pressed})=>({paddingHorizontal:22,paddingVertical:12,borderRadius:22,borderWidth:1,borderColor:'#8cb6ee',opacity:pressed?0.6:1})}><Text style={{color:'#f2f4f7',fontSize:16,fontWeight:'700'}}>Back to the app</Text></Pressable>
   <Text selectable style={{color:'#6f7783',fontSize:11.5,lineHeight:16,textAlign:'center'}}>{this.state.detail}</Text>
  </View>;
 }
}

export function watchForCrashes(){
 try{
  const utils=(globalThis as {ErrorUtils?:Utils}).ErrorUtils;if(!utils)return;
  const before=utils.getGlobalHandler();
  utils.setGlobalHandler((error,isFatal)=>{
   try{
    if(isFatal!==false){const e=error as {message?:unknown;stack?:unknown;componentStack?:unknown}|null;
     writeProgress<Note>('device',KEY,{message:String(e?.message??error).slice(0,600),stack:(String(e?.stack??'')+(e?.componentStack?'\n'+String(e.componentStack):'')).slice(0,2800),at:new Date().toISOString(),version:`${Application.nativeApplicationVersion??''} (${Application.nativeBuildVersion??''}) ${Platform.OS} ${Platform.Version}`});}
   }catch{}
   before(error,isFatal);
  });
 }catch{}
}

/** After sign-in: send a saved crash note once, then forget it. Kept if there is no signal, to try next time. */
export async function sendCrashNote(){
 try{
  const n=readProgress<Note|null>('device',KEY,null);if(!n||!n.message)return;
  await api('/api/feedback','POST',{category:'bug',body:`App closed on an error: ${n.message}`,context:{client:'native',crash:true,at:n.at,version:n.version,stack:n.stack}});
  writeProgress<Note|null>('device',KEY,null);
 }catch{}
}
