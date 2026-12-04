import * as Application from 'expo-application';
import {Platform} from 'react-native';
import {api} from './api';
import {readProgress,writeProgress} from './localProgress';

/* When the app hits an error it can't recover from, iOS and Android close it and Apple's or Google's report has no error text.
   This keeps the text on the phone at that moment and sends it with the rider's next sign-in as a bug report, so it can be
   fixed. Only the error and where in the code it happened: nothing the rider typed. */
type Note={message:string;stack:string;at:string;version:string};
const KEY='crash-note';
type Handler=(error:unknown,isFatal?:boolean)=>void;
type Utils={getGlobalHandler:()=>Handler;setGlobalHandler:(h:Handler)=>void};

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
