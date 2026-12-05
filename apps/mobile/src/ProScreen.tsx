// BAK Pro: the one screen that sells the paid side. Opened from the plan card, the used-up moment in chat, the Account
// row and a quiet link in the empty chat. Honest by construction: every feature line comes from shared/pro-flow.ts
// (which reads the plan gates), and every price is the store's own string. If the store offers do not load, the rider
// sees "Price shown in the App Store" (or "in Google Play") and a Retry, never a number we made up.
import React,{useCallback,useEffect,useState} from 'react';
import {DISPLAY} from './theme';
import {ActivityIndicator,Linking,Platform,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import type {PurchasesPackage} from 'react-native-purchases';
import {TIER_LABEL,type Tier} from '../../../shared/plans';
import {LAUNCH_OFFER,PREMIUM_LINE,priceInStore,PRIVACY_URL,PRO_EYEBROW,PRO_HEADLINE,PRO_SUBHEAD,renewalDisclosure,TERMS_URL,planComparison,proValueRows,trialDisclosure,type UsageView} from '../../../shared/pro-flow';
const STORE=Platform.OS==='android'?'google' as const:'apple' as const;
import {userErrorText} from '../../../shared/user-error';
import {api} from './api';
import {offerings,purchase,restore,trialEligible} from './billing';
import {freeTrialLength,priceLine,sortPackages,trialLine} from './storePackages';
import {MetalPanel} from './MetalPanel';
import {Pressable} from './Touch';
import {BlueFace,Button,Icon,LinkAction,MetalMark,Notice,Page,blueLift,colors,onBlueText,type IconName} from './ui';

const ICON:Record<'chat'|'video'|'image',IconName>={chat:'chat',video:'video',image:'image'};
const hair={borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#2a2f39'} as const;
const open=(url:string,fail:(t:string)=>void)=>void Linking.openURL(url).catch(e=>fail(userErrorText(e)));

/** The primary buy button: the plan name and the store's price line on the blue face. */
function BuyButton({title,price,disabled,onPress}:{title:string;price:string;disabled:boolean;onPress:()=>void}){
 return <Pressable haptic="press" accessibilityRole="button" accessibilityLabel={`${title}, ${price}`} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={({pressed})=>[{borderRadius:28,minHeight:56,paddingVertical:14,paddingHorizontal:22,justifyContent:'center',overflow:'visible'},!disabled&&[blueLift,pressed&&{shadowOpacity:0.3,transform:[{translateY:1}]}],disabled&&{backgroundColor:'#16191f'}]}>
  {({pressed})=><>{!disabled&&<BlueFace radius={28} pressed={pressed}/>}
   <View style={{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:12}}>
    <Text style={[{fontSize:17,fontWeight:'800',color:disabled?'#7d8593':'#fff'},!disabled&&onBlueText]}>{title}</Text>
    <Text style={[{fontSize:15.5,fontWeight:'700',color:disabled?'#7d8593':'#fff'},!disabled&&onBlueText]}>{price}</Text>
   </View></>}
 </Pressable>;
}

/** One value row: icon in a dark well, the title, one line under it. */
function ValueRow({icon,title,detail,last}:{icon:IconName;title:string;detail:string;last:boolean}){
 return <View accessible accessibilityLabel={`${title}. ${detail}`} style={[{flexDirection:'row',gap:14,paddingVertical:14},!last&&{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'rgba(255,255,255,0.08)'}]}>
  
  <View style={{flex:1,gap:3}}><Text style={{color:colors.text,fontSize:16.5,fontWeight:'800',letterSpacing:-0.2}}>{title}</Text><Text style={{color:'#b9c0cb',fontSize:13.5,lineHeight:19}}>{detail}</Text></View>
 </View>;
}

/** Free / Premium / Pro, compact. Every cell is read from the plan code, so nothing here can drift from what is gated. */
function Comparison({current}:{current:Tier}){
 const rows=planComparison(),tiers:Tier[]=['free','premium','pro'];
 const head=(t:Tier)=><View key={t} style={{flex:1,alignItems:'center',gap:3}}><Text style={{color:t==='pro'?colors.accent:'#adb5c1',fontSize:13.5,fontWeight:'800',letterSpacing:0}}>{TIER_LABEL[t]}</Text>{t===current&&<Text style={{color:'#8f97a4',fontSize:10,fontWeight:'700',letterSpacing:0.8}}>YOURS</Text>}</View>;
 return <View accessibilityRole="summary" accessibilityLabel={'Plans compared. '+rows.map(r=>`${r.feature}: Free ${r.free}, Premium ${r.premium}, Pro ${r.pro}.`).join(' ')} style={{gap:0}}>
  <View style={{flexDirection:'row',paddingBottom:10}}><View style={{flex:1.5}}/>{tiers.map(head)}</View>
  {rows.map((r,i)=><View key={r.feature} style={[{flexDirection:'row',alignItems:'center',paddingVertical:10,gap:4},hair]}>
   <Text style={{flex:1.5,color:'#d6dbe3',fontSize:13,lineHeight:17,fontWeight:'600'}}>{r.feature}</Text>
   {tiers.map(t=>{const v=r[t];const yes=v==='Included',no=v==='—';return <View key={t} style={{flex:1,alignItems:'center',paddingHorizontal:2}}>
    {yes?<Icon name="check" size={17} color={t==='pro'?colors.accent:'#bfe3c8'} weight={2.4}/>:no?<Text accessibilityLabel="Not included" style={{color:'#4f5663',fontSize:15}}>—</Text>:<Text style={{color:t==='pro'?colors.text:'#adb5c1',fontSize:11.5,lineHeight:15,fontWeight:t==='pro'?'800':'600',textAlign:'center'}}>{v}</Text>}
   </View>;})}
  </View>)}
 </View>;
}

export function ProScreen(){
 const [usage,setUsage]=useState<UsageView|null>(null),[packages,setPackages]=useState<PurchasesPackage[]|null>(null),[storeError,setStoreError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 // Free trials: only what the store product carries, and only for a rider the store says can still have one.
 const [trialOk,setTrialOk]=useState<Set<string>>(new Set());
 useEffect(()=>{let live=true;const ids=(packages??[]).filter(p=>freeTrialLength(p)).map(p=>p.product.identifier);if(!ids.length){setTrialOk(new Set());return;}trialEligible(ids).then(s=>{if(live)setTrialOk(s);});return()=>{live=false;};},[packages]);
 const trialOf=(p:PurchasesPackage)=>trialOk.has(p.product.identifier)?freeTrialLength(p):null;
 const loadUsage=useCallback(()=>{api<UsageView>('/api/usage').then(setUsage).catch(()=>{});},[]);
 const loadStore=useCallback(()=>{setStoreError('');offerings().then(p=>{setPackages(p);if(!p.length)setStoreError('Plans are not available from the store yet.');}).catch(e=>{setPackages([]);setStoreError(userErrorText(e,'The store could not be reached.'));});},[]);
 useFocusEffect(loadUsage);useEffect(loadStore,[loadStore]);
 async function task(action:()=>Promise<unknown>,success:string){setBusy(true);setNotice('');try{await action();setNotice(success);loadUsage();}catch(e){if((e as {userCancelled?:boolean}).userCancelled)setNotice('Purchase cancelled.');else setNotice(userErrorText(e));}finally{setBusy(false);}}
 const tier=usage?.tier??'free',beta=usage?.access_mode==='beta',onPro=tier==='pro';
 const groups=sortPackages(packages??[]),loading=packages===null,storeDown=!loading&&(!!storeError||(!groups.pro.length&&!groups.premium.length&&!groups.other.length));
 const manage=()=>open(Platform.OS==='ios'?'https://apps.apple.com/account/subscriptions':'https://play.google.com/store/account/subscriptions',setNotice);
 return <Page title="">
  <MetalPanel radius={22}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><MetalMark width={22}/><Text style={{color:'#c9cfd9',fontSize:15,fontWeight:'800',letterSpacing:0}}>{PRO_EYEBROW}</Text></View>
    {beta&&<Text style={{color:'#9aa2ae',fontSize:13.5,fontWeight:'700',letterSpacing:0}}>{LAUNCH_OFFER}</Text>}
   </View>
   <Text accessibilityRole="header" style={{color:colors.text,fontSize:27,lineHeight:35,...DISPLAY,letterSpacing:0}}>{PRO_HEADLINE}</Text>
   <Text style={{color:'#c9cfd9',fontSize:15,lineHeight:22}}>{PRO_SUBHEAD}</Text>
   <View style={{paddingTop:4}}>{proValueRows().map((r,i,all)=><ValueRow key={r.title} icon={ICON[r.icon]} title={r.title} detail={r.detail} last={i===all.length-1}/>)}</View>
  </MetalPanel>

  {/* The buttons: Pro first, then Premium smaller. Prices and periods are the store's own words. */}
  <View style={{gap:12,paddingTop:6}}>
   {onPro&&<Notice text={beta?'You are on Pro for the launch offer. Thanks for riding with us.':'You are on Pro. Thanks for riding with us.'}/>}
   {loading&&<View style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:8}}><ActivityIndicator color={colors.accent}/><Text style={{color:colors.muted,fontSize:14}}>Checking store prices…</Text></View>}
   {!loading&&!storeDown&&<>
    {groups.pro.map(p=>{const t=onPro?null:trialOf(p);return <View key={p.identifier} style={{gap:6}}><BuyButton title={t?`Try ${p.product.title||'BAK Pro'} free`:p.product.title||'BAK Pro'} price={t?`${t} free`:priceLine(p)} disabled={busy||onPro} onPress={()=>void task(()=>purchase(p),t?'Your free trial has started. You are on Pro.':'Purchase received. You are on Pro.')}/>{!!t&&<Text style={{color:'#c9cfd9',fontSize:13,lineHeight:18,paddingHorizontal:6}}>{trialLine(p,t)}. Cancel before the trial ends and you pay nothing.</Text>}{!!p.product.description&&<Text style={{color:'#8f97a4',fontSize:12.5,lineHeight:17,paddingHorizontal:6}}>{p.product.description}</Text>}</View>;})}
    {groups.other.map(p=><BuyButton key={p.identifier} title={p.product.title} price={priceLine(p)} disabled={busy} onPress={()=>void task(()=>purchase(p),'Purchase received and your plan is updated.')}/>)}
    {groups.premium.length>0&&<View style={{gap:8,paddingTop:8}}>
     <Text style={{color:'#9aa2ae',fontSize:13.5,fontWeight:'700',letterSpacing:0}}>Or {TIER_LABEL.premium}</Text>
     <Text style={{color:colors.muted,fontSize:13.5,lineHeight:19}}>{PREMIUM_LINE}</Text>
     {groups.premium.map(p=>{const t=tier==='free'?trialOf(p):null;return <View key={p.identifier} style={{gap:6}}><Button secondary disabled={busy||tier!=='free'} title={t?`Try ${p.product.title||TIER_LABEL.premium} free · ${t}`:`${p.product.title||TIER_LABEL.premium} · ${priceLine(p)}`} onPress={()=>void task(()=>purchase(p),t?'Your free trial has started. You are on Premium.':'Purchase received. You are on Premium.')}/>{!!t&&<Text style={{color:'#c9cfd9',fontSize:13,lineHeight:18,paddingHorizontal:6}}>{trialLine(p,t)}. Cancel before the trial ends and you pay nothing.</Text>}</View>;})}
    </View>}
    {groups.packs.length>0&&<View style={{gap:4,paddingTop:10}}>
     <Text style={{color:'#9aa2ae',fontSize:13.5,fontWeight:'700',letterSpacing:0}}>Question packs</Text>
     <Text style={{color:colors.muted,fontSize:13.5,lineHeight:19}}>Extra questions that never expire, used after your included ones.</Text>
     {groups.packs.map(p=><Pressable key={p.identifier} accessibilityRole="button" accessibilityLabel={`${p.product.title}, ${p.product.priceString}`} disabled={busy} onPress={()=>void task(()=>purchase(p),'Credits added.')} style={({pressed})=>[{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:13,opacity:pressed?0.6:1},hair]}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'600'}}>{p.product.title}</Text><Text style={{color:colors.text,fontSize:15,fontWeight:'700'}}>{p.product.priceString}</Text></Pressable>)}
    </View>}
   </>}
   {storeDown&&<View style={{gap:10}}>
    <BuyButton title="BAK Pro" price={priceInStore(STORE)} disabled onPress={()=>{}}/>
    <Notice text={storeError||priceInStore(STORE)}/>
    <LinkAction title="Retry" disabled={busy} onPress={()=>{setPackages(null);loadStore();}}/>
   </View>}
   <Notice text={notice}/>
  </View>

  {/* Apple 3.1.2: price and period are on each button; renewal and cancellation terms, Terms of Use (EULA) and Privacy Policy sit with them. */}
  <View style={{gap:8}}>
   {(()=>{const t=[...groups.pro,...groups.premium].map(trialOf).find(Boolean);return t?<Text style={{color:'#9aa2ae',fontSize:12,lineHeight:17}}>{trialDisclosure(t)}</Text>:null;})()}
   <Text style={{color:'#9aa2ae',fontSize:12,lineHeight:17}}>{renewalDisclosure(STORE)}</Text>
   <View style={{flexDirection:'row',gap:22,flexWrap:'wrap'}}><LinkAction muted arrow={false} title="Terms of Use (EULA)" onPress={()=>open(TERMS_URL,setNotice)}/><LinkAction muted arrow={false} title="Privacy Policy" onPress={()=>open(PRIVACY_URL,setNotice)}/></View>
   <View style={{flexDirection:'row',gap:22,flexWrap:'wrap'}}><LinkAction muted arrow={false} disabled={busy} title="Restore purchases" onPress={()=>void task(restore,'Purchases restored.')}/><LinkAction muted arrow={false} title="Manage subscription" onPress={manage}/></View>
  </View>

  <View style={[{paddingTop:18,gap:12},hair]}>
   <Text style={{color:'#9aa2ae',fontSize:13.5,fontWeight:'700',letterSpacing:0}}>What each plan gives</Text>
   <Comparison current={tier}/>
   <Text style={{color:'#8f97a4',fontSize:12.5,lineHeight:18}}>Your Garage, specs, logs, notes and community are yours on every plan. Only Ask BAK's allowance, clip coaching and the photo-edit count change.</Text>
  </View>
 </Page>;
}
