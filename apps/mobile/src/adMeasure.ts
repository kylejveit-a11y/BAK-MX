import {AppState,Platform} from 'react-native';
import {readProgress,writeProgress} from './localProgress';

/* Ad measurement: tells Meta an install (and a sign-up or a subscription) happened, so BAK can see which of its ads worked.
   Nothing here shows ads in the app, and no ride, bike, question or message content is sent.
   iPhone: Apple's tracking prompt is asked once. If the rider says no, Meta only gets Apple's anonymous install count.
   The SDK is off until this file starts it; any failure is swallowed so measurement can never break the app. */
type Fb=typeof import('react-native-fbsdk-next');
let fb:Fb|null=null,started=false,starting=false;
function sdk():Fb|null{if(fb)return fb;try{fb=require('react-native-fbsdk-next') as Fb;}catch{fb=null;}return fb;}
const off=()=>process.env.EXPO_PUBLIC_SAMPLE_BUILD==='1'||(Platform.OS!=='ios'&&Platform.OS!=='android');

async function askApple():Promise<boolean>{
 try{
  const att=require('expo-tracking-transparency') as typeof import('expo-tracking-transparency');
  const now=await att.getTrackingPermissionsAsync();
  if(now.granted)return true;
  if(!now.canAskAgain||now.status!=='undetermined')return false;
  return (await att.requestTrackingPermissionsAsync()).granted;
 }catch{return false;}
}

/** Called once the app is on screen. Safe to call again: it only ever starts once. */
export async function startAdMeasure(){
 if(started||starting||off())return;
 if(AppState.currentState!=='active')return; // Apple only shows its prompt while the app is in front
 starting=true;
 try{
  const m=sdk();if(!m)return;
  if(Platform.OS==='ios'){const yes=await askApple();await m.Settings.setAdvertiserTrackingEnabled(yes);}
  else m.Settings.setAdvertiserIDCollectionEnabled(true);
  m.Settings.setAutoLogAppEventsEnabled(true);
  m.Settings.initializeSDK();
  started=true;
 }catch{}finally{starting=false;}
}

function log(name:string,params?:Record<string,string|number>){if(!started)return;try{const m=sdk();if(params)m?.AppEventsLogger.logEvent(name,params);else m?.AppEventsLogger.logEvent(name);}catch{}}

/** A new account on this phone, counted once. `createdAt` is the account's own creation time. */
export function adSignedUp(userId:string,createdAt:string|undefined){
 try{
  if(!createdAt||Date.now()-new Date(createdAt).getTime()>30*60*1000)return;
  if(readProgress('device','ad-signup','')===userId)return;
  writeProgress('device','ad-signup',userId);
  log('fb_mobile_complete_registration');
 }catch{}
}

/** A store plan was bought. Only that it happened, not the price. */
export function adSubscribed(){log('Subscribe');}
