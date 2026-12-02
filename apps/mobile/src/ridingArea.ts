/** Riding area, for Near me. The rider chooses to set it; the phone's position is used once and the server keeps only a
 *  rounded spot several miles across. Nothing here runs unless the rider taps Near me. */
import {useCallback,useEffect,useState} from 'react';
import {Alert} from 'react-native';
import * as Location from 'expo-location';
import {api} from './api';

async function saveArea():Promise<'set'|'denied'|'failed'>{
 try{
  const p=await Location.requestForegroundPermissionsAsync();
  if(!p.granted)return 'denied';
  const at=await Location.getLastKnownPositionAsync()??await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Low});
  await api('/api/riding-area','PUT',{lat:at.coords.latitude,lng:at.coords.longitude});
  return 'set';
 }catch{return 'failed';}
}
/** `set` is null until known. `ensure` asks before using location and resolves true once an area is saved. */
export function useRidingArea(active:boolean){
 const [set,setSet]=useState<boolean|null>(null);
 useEffect(()=>{if(!active||set!==null)return;let live=true;api<{set:boolean}>('/api/riding-area').then(r=>{if(live)setSet(r.set);}).catch(()=>{});return()=>{live=false;};},[active,set]);
 const save=useCallback(async()=>{const r=await saveArea();if(r==='set'){setSet(true);return true;}
  Alert.alert(r==='denied'?'Location is off for BAK MX':'Couldn’t set your area',r==='denied'?'Turn on location for BAK MX in Settings to use Near me. It is only used when you set or update your riding area.':'Check your connection and try again.');return false;},[]);
 const ensure=useCallback(()=>new Promise<boolean>(resolve=>{
  if(set){resolve(true);return;}
  Alert.alert('Set your riding area?','BAK MX uses your location once and saves a rounded area a few miles across, never your exact spot. Riders near you can then find you, and you can find them. You can remove it any time.',
   [{text:'Not now',style:'cancel',onPress:()=>resolve(false)},{text:'Set my area',onPress:()=>{void save().then(resolve);}}],{cancelable:true,onDismiss:()=>resolve(false)});
 }),[set,save]);
 const remove=useCallback(async()=>{try{await api('/api/riding-area','DELETE');setSet(false);return true;}catch{return false;}},[]);
 return {set,ensure,update:save,remove};
}
