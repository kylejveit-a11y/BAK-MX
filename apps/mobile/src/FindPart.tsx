// Find a part: the rider opens it on purpose. Parts on file for this exact bike (factory list and aftermarket list),
// where to buy each, and a saved parts list. Also the one quiet line under an Ask BAK answer that opens it.
// Rules (Kyle): never push sales, nothing shown that is not on file for the bike. Prices are shown as what the store
// listed when BAK last checked, and say so.
import React,{useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,Image,Linking,Modal,Platform,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {api} from './api';
import {Button,Card,colors,Copy,Field,LinkAction,Notice,Switch} from './ui';
import {tint,DISPLAY} from './theme';
import {Icon,type IconName} from './Icon';
import {partSystems} from '../../../shared/installed-parts';
import {Pressable} from './Touch';
import {RaisedFace,raisedLift,well} from './Raised';
import {copyText} from './copy';
import type {Bike} from '../../../shared/types';
import {PARTNER_NOTE,partnerUrl,setPartners,isPartnerUrl,type PartnerSource} from '../../../shared/store-partner';
import {chatParts,type FoundPart,type StoreLink} from '../../../shared/parts-hunter';

type Found={query:string;system?:string;types?:{label:string;count:number}[];factory:FoundPart[];aftermarket:FoundPart[];has_factory_list:boolean;has_aftermarket_list:boolean};
type Saved={id:string;kind:'factory'|'aftermarket';brand:string;name:string;part_number:string;stores:StoreLink[]};
const QUICK=['Brake pads','Chain','Sprocket','Air filter','Fork seals','Clutch plates','Spark plug','Wheel bearings','Grips','Levers'];
const errorText=(e:unknown)=>e instanceof Error?e.message:'Something went wrong. Please try again.';
const keyOf=(p:{kind:string;brand:string;name:string;part_number:string})=>`${p.kind}|${p.brand}|${p.name}|${p.part_number}`.toLowerCase();

// The Ask BAK line hands its search to this screen.
let pending='';const waiting=new Set<(q:string)=>void>();
export const SOURCE:PartnerSource=Platform.OS==='android'?'android':'ios';
let partnersLoaded=false;
/** Once per app run: the server's current partner list, so links follow it. A failure keeps the built-in list. */
export function loadPartners(){if(partnersLoaded)return;partnersLoaded=true;api<{partners:unknown}>('/api/partners').then(r=>setPartners(r.partners)).catch(()=>{partnersLoaded=false;});}
export function openFindPart(query:string,go:()=>void){pending=query;go();waiting.forEach(f=>f(query));}

const SOFT='#9aa2ae',EDGE='#2a2f39';
const tidy=(name:string)=>name===name.toUpperCase()&&/[A-Z]/.test(name)?name.toLowerCase().replace(/(^|[\s,(])([a-z])/g,(_,a,b)=>a+b.toUpperCase()).replace(/\bRr\b\.?/g,'Rear').replace(/\bFr\b\.?/g,'Front'):name;
function Pill({title,onPress,strong=false,disabled=false,label}:{title:string;onPress:()=>void;strong?:boolean;disabled?:boolean;label?:string}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label??title} disabled={disabled} onPress={onPress} style={({pressed})=>({paddingHorizontal:14,paddingVertical:9,borderRadius:18,borderWidth:1,borderColor:strong?colors.accent:EDGE,backgroundColor:strong?tint(0.14):'transparent',opacity:disabled?0.55:pressed?0.6:1})}>
  <Text style={{color:colors.text,fontSize:14,fontWeight:'700'}}>{title}</Text></Pressable>;
}
/** A raised key for a card's own actions (Where to buy, Save): reads as a pressable button, not an outline. */
function Key({title,onPress,icon,on=false,plain=false,disabled=false,label,expanded}:{title:string;onPress:()=>void;icon?:IconName;on?:boolean;plain?:boolean;disabled?:boolean;label?:string;expanded?:boolean}){
 return <Pressable haptic="tap" accessibilityRole="button" accessibilityLabel={label??title} accessibilityState={{disabled,expanded}} disabled={disabled} onPress={onPress}
  style={({pressed})=>[{minHeight:40,paddingHorizontal:15,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,opacity:disabled&&!on?0.5:1},raisedLift,{shadowRadius:6,shadowOffset:{width:0,height:3}},pressed&&{transform:[{translateY:1}]}]}>
  {({pressed})=><><RaisedFace radius={12} pressed={pressed||on} tint={on||plain?undefined:'blue'}/><Text style={{color:'#f2f4f7',fontSize:14,fontWeight:'700'}}>{title}</Text>{!!icon&&<Icon name={icon} size={15} color={on?'#9fdcb3':'#c9d4e6'} weight={2.1}/>}</>}</Pressable>;
}
function Tag({text,accent=false}:{text:string;accent?:boolean}){return <View style={{paddingHorizontal:8,paddingVertical:3,borderRadius:8,backgroundColor:accent?tint(0.18):'#1b2029'}}><Text style={{color:accent?colors.text:'#c9cfd9',fontSize:12,fontWeight:'700'}}>{text}</Text></View>;}
const money=(n:number)=>'$'+(Number.isInteger(n)?String(n):n.toFixed(2));
const firstNumber=(p:{part_number:string})=>p.part_number.split(/\s+/)[0]??'';
/** Store buttons right on the card, cheapest first, with the price each store showed when BAK last checked. */
type TapPart={kind?:string;brand?:string;part_number?:string};
/** Count the tap (no rider identity is kept). Never holds up opening the store. */
function countTap(s:StoreLink,part?:TapPart){const url=partnerUrl(s.url,SOURCE);void api('/api/store-taps','POST',{store:s.store,source:SOURCE,paying:isPartnerUrl(url),kind:part?.kind==='factory'||part?.kind==='aftermarket'?part.kind:'',brand:(part?.brand??'').slice(0,80),part_number:(part?.part_number??'').slice(0,80)}).catch(()=>{});}
export function Buy({stores,part}:{stores:StoreLink[];part?:TapPart}){
 useEffect(loadPartners,[]);
 if(!stores.length)return <View style={[{borderRadius:12,padding:13},well]}><Text style={{color:SOFT,fontSize:13.5,lineHeight:19}}>No store on file can look this one up yet. Copy the part number for your dealer.</Text></View>;
 const sorted=[...stores].sort((x,y)=>Number(x.in_stock===false)-Number(y.in_stock===false)||(x.price??1e9)-(y.price??1e9));
 return <View style={{gap:8}}>{sorted.map((s,i)=><Pressable key={s.store} haptic="tap" accessibilityRole="link" accessibilityLabel={`Open this part at ${s.store}${s.price?`, ${money(s.price)} when last checked`:''}${s.in_stock===false?', out of stock':''}`} onPress={()=>{countTap(s,part);void Linking.openURL(partnerUrl(s.url,SOURCE)).catch(()=>{});}}
  style={({pressed})=>[{minHeight:44,paddingHorizontal:14,borderRadius:12,flexDirection:'row',alignItems:'center',gap:10},raisedLift,{shadowRadius:6,shadowOffset:{width:0,height:3}},pressed&&{transform:[{translateY:1}]}]}>
  {({pressed})=><><RaisedFace radius={12} pressed={pressed} tint={i===0?'blue':undefined}/><View style={{flex:1}}><Text style={{color:'#f2f4f7',fontSize:14.5,fontWeight:'700'}}>{s.how==='listing'?s.store:`Search ${s.store}`}</Text>{s.in_stock!==undefined&&<Text style={{color:s.in_stock?'#d5deee':'#ffb4a8',fontSize:11.5,fontWeight:'600'}}>{s.in_stock?'In stock':'Out of stock'}</Text>}</View>{!!s.was&&<Text style={{color:'#d5deee',fontSize:12.5,textDecorationLine:'line-through'}}>{money(s.was)}</Text>}{!!s.price&&<Text style={{color:'#fff',fontSize:15,fontWeight:'800'}}>{money(s.price)}</Text>}<Icon name="arrowRight" size={15} color="#d5deee" weight={2.1}/></>}</Pressable>)}</View>;
}
function CopyNumber({n,more}:{n:string;more?:boolean}){return <Pressable accessibilityRole="button" accessibilityLabel={`Part number ${n}. Tap to copy`} onPress={()=>copyText(n,'Part number copied')} hitSlop={8} style={{flexDirection:'row',alignItems:'center',gap:8,flexShrink:1}}><Text numberOfLines={1} style={{color:SOFT,fontSize:12.5,flexShrink:1}}>Part no. {n}{more?' and others':''}</Text><Text style={{color:'#a9c6f7',fontSize:12.5,fontWeight:'800'}}>Copy</Text></Pressable>;}
function SaveLink({saved,busy,onSave}:{saved:boolean;busy:boolean;onSave:()=>void}){return <Pressable accessibilityRole="button" accessibilityLabel={saved?'On my parts list':'Save to my parts list'} accessibilityState={{disabled:saved||busy}} disabled={saved||busy} onPress={onSave} hitSlop={10} style={{flexDirection:'row',alignItems:'center',gap:5}}>{saved&&<Icon name="check" size={14} color="#9fdcb3" weight={2.2}/>}<Text style={{color:saved?'#9fdcb3':'#a9c6f7',fontSize:14,fontWeight:'800'}}>{saved?'On my list':'Save'}</Text></Pressable>;}
/** One aftermarket product, laid out like a store listing: brand and price, the real name, what it is, then the stores. */
/** The store's own photo of the product, on white as the store shot it. Hidden if it is missing or fails to load. */
function StorePhoto({uri,size,height}:{uri?:string;size?:number;height?:number}){
 const [bad,setBad]=useState(false);
 if(!uri||bad)return null;
 return <View style={size?{width:size,height:size,borderRadius:10,backgroundColor:'#fff',overflow:'hidden'}:{height,borderRadius:12,backgroundColor:'#fff',overflow:'hidden'}}><Image source={{uri}} accessibilityIgnoresInvertColors resizeMode="contain" onError={()=>setBad(true)} style={{flex:1,margin:size?4:10}}/></View>;
}
/** One aftermarket product, as a compact row (2026-12-05): small photo, brand, name and price, so several fit on a screen.
 *  Tapping it opens the rest in place: the large photo, what it is, the stores, the part number and Save. */
function ProductCard({p,saved,onSave,busy}:{p:FoundPart;saved:boolean;onSave:()=>void;busy:boolean}){
 const [open,setOpen]=useState(false);
 const n=firstNumber(p),more=(p.numbers?.length??0)>1||p.part_number.includes(' '),priced=p.stores.filter(s=>s.price).length;
 const inStock=p.stores.some(s=>s.in_stock===true),stockKnown=p.stores.some(s=>s.in_stock!==undefined);
 const sub=[p.type&&p.type!=='Small parts and accessories'?p.type:'',p.position?(p.position==='front'?'Front':'Rear'):'',stockKnown&&!inStock?'Out of stock':''].filter(Boolean).join(' · ');
 return <View style={[{borderRadius:16},raisedLift]}><RaisedFace radius={16}/>
  <Pressable haptic="tap" accessibilityRole="button" accessibilityState={{expanded:open}} accessibilityLabel={`${p.brand}. ${p.name}${p.price_from!==undefined?`, ${priced>1?'from ':''}${money(p.price_from)}`:''}. ${open?'Hides':'Shows'} the stores and details`} onPress={()=>setOpen(!open)}
   style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,padding:12,opacity:pressed?0.8:1})}>
   {p.image?<StorePhoto uri={p.image} size={60}/>:<View style={{width:60,height:60,borderRadius:10,backgroundColor:'#12151b',alignItems:'center',justifyContent:'center'}}><Icon name="thandle" size={22} color="#4b5260"/></View>}
   <View style={{flex:1,gap:2}}>
    <Text numberOfLines={1} style={{color:'#a9c6f7',fontSize:12.5,fontWeight:'800',letterSpacing:0.2}}>{p.brand}</Text>
    <Text numberOfLines={open?4:2} style={{color:colors.text,fontSize:15,lineHeight:20,fontWeight:'700'}}>{p.name}</Text>
    {!!sub&&<Text numberOfLines={1} style={{color:stockKnown&&!inStock?'#ffb4a8':SOFT,fontSize:12.5}}>{sub}</Text>}
   </View>
   <View style={{alignItems:'flex-end',gap:4}}>{p.price_from!==undefined&&<Text style={{color:'#fff',fontSize:15.5,fontWeight:'800'}}>{priced>1?'From ':''}{money(p.price_from)}</Text>}<Icon name={open?'chevronUp':'chevronDown'} size={15} color="#6f7784" weight={2}/></View>
  </Pressable>
  {open&&<View style={{gap:10,paddingHorizontal:14,paddingBottom:14}}>
   <StorePhoto uri={p.image} height={170}/>
   {p.variant?<Text style={{color:'#c3cad6',fontSize:14,lineHeight:20}}><Text style={{color:colors.text,fontWeight:'800'}}>{p.variant.name}. </Text>{p.variant.plain}</Text>:!!p.note&&<Text style={{color:'#b4bac6',fontSize:14,lineHeight:20}}>{p.note}</Text>}
   {!!p.options&&<Text style={{color:SOFT,fontSize:12.5,lineHeight:18}}>Comes in: {p.options.slice(0,4).join(', ')}{p.options.length>4?` and ${p.options.length-4} more`:''}</Text>}
   <Buy stores={p.stores} part={p}/>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'rgba(255,255,255,0.1)',paddingTop:10}}>{n?<CopyNumber n={n} more={more}/>:<View/>}<SaveLink saved={saved} busy={busy} onSave={onSave}/></View>
  </View>}
 </View>;
}
/** One factory part: the maker's shorthand tidied up, where it sits, its number, and the stores that can look it up. */
function FactoryCard({p,saved,onSave,busy}:{p:FoundPart;saved:boolean;onSave:()=>void;busy:boolean}){
 return <View style={[{borderRadius:14,padding:14,gap:10},well]}>
  <View style={{gap:4}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>{tidy(p.name)}</Text>
   {(!!p.where||!!p.position)&&<Text style={{color:SOFT,fontSize:12.5}}>{[p.where&&`Shown in the ${tidy(p.where)} diagram`,p.position&&(p.position==='front'?'Front':'Rear')].filter(Boolean).join(' · ')}</Text>}</View>
  <Buy stores={p.stores} part={p}/>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12}}><CopyNumber n={p.part_number}/><SaveLink saved={saved} busy={busy} onSave={onSave}/></View>
 </View>;
}
function Chip({title,count,on,onPress}:{title:string;count?:number;on:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityState={{selected:on}} onPress={onPress} style={{paddingHorizontal:13,paddingVertical:8,borderRadius:16,borderWidth:1,borderColor:on?colors.accent:EDGE,backgroundColor:on?tint(0.16):'transparent'}}><Text style={{color:colors.text,fontSize:13.5,fontWeight:'700'}}>{title}{count!==undefined&&<Text style={{color:on?'#bcd0f5':SOFT,fontWeight:'600'}}>  {count}</Text>}</Text></Pressable>;
}
/** A filter as a drop-down (2026-12-05): one small key showing the current choice, opening a sheet of the options with their
 *  counts. Four of these sit in two rows where four full-width chip rows used to push the parts off the first screen. */
type DropOption={value:string;label:string;count?:number};
function Drop({label,value,options,onChange,wide}:{label:string;value:string;options:DropOption[];onChange:(value:string)=>void;wide?:boolean}){
 const [open,setOpen]=useState(false);const insets=useSafeAreaInsets();
 const current=options.find(o=>o.value===value)??options[0],active=!wide&&current!==options[0];
 return <>
  <Pressable haptic="tap" accessibilityRole="button" accessibilityLabel={`${label}: ${current?.label??''}. Opens the choices`} onPress={()=>setOpen(true)}
   style={({pressed})=>({flexGrow:1,flexBasis:wide?'100%':'46%',minHeight:50,borderRadius:12,borderWidth:1,borderColor:active?colors.accent:EDGE,backgroundColor:active?tint(0.14):'#0e1015',paddingHorizontal:13,paddingVertical:7,flexDirection:'row',alignItems:'center',gap:8,opacity:pressed?0.75:1})}>
   <View style={{flex:1,gap:1}}><Text style={{color:SOFT,fontSize:11.5,fontWeight:'700'}}>{label}</Text><Text numberOfLines={1} style={{color:colors.text,fontSize:wide?16.5:14.5,fontWeight:'700'}}>{current?.label??''}</Text></View>
   <Icon name="chevronDown" size={15} color={active?'#bcd0f5':SOFT} weight={2}/>
  </Pressable>
  <Modal visible={open} transparent animationType="slide" onRequestClose={()=>setOpen(false)}>
   <View style={{flex:1,justifyContent:'flex-end'}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={()=>setOpen(false)} style={{flex:1,backgroundColor:'rgba(0,0,0,0.6)'}}/>
    <View style={{maxHeight:'72%',backgroundColor:'#14171d',borderTopLeftRadius:20,borderTopRightRadius:20,borderTopWidth:1,borderColor:'#262b35',paddingBottom:Math.max(insets.bottom,12)}}>
     <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:18,paddingTop:16,paddingBottom:10}}><Text accessibilityRole="header" style={{color:colors.text,fontSize:17,fontWeight:'800'}}>{label}</Text><Pressable accessibilityRole="button" hitSlop={12} onPress={()=>setOpen(false)}><Text style={{color:'#a9c6f7',fontSize:15,fontWeight:'800'}}>Done</Text></Pressable></View>
     <ScrollView keyboardShouldPersistTaps="handled">{options.map((o,i)=>{const on=o===current;return <Pressable key={o.value||'all'} haptic="select" accessibilityRole="button" accessibilityState={{selected:on}} onPress={()=>{setOpen(false);if(!on)onChange(o.value);}}
      style={({pressed})=>({minHeight:50,paddingHorizontal:18,flexDirection:'row',alignItems:'center',gap:12,borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.08)',backgroundColor:pressed?'#1b2029':on?tint(0.12):'transparent'})}>
      <Text numberOfLines={1} style={{flex:1,color:colors.text,fontSize:16,fontWeight:on?'800':'500'}}>{o.label}</Text>
      {o.count!==undefined&&<Text style={{color:SOFT,fontSize:13.5,fontWeight:'600'}}>{o.count}</Text>}
      {on&&<Icon name="check" size={17} color="#a9c6f7" weight={2.4}/>}
     </Pressable>;})}</ScrollView>
    </View>
   </View>
  </Modal>
 </>;
}
function Row({label,children}:{label:string;children:React.ReactNode}){return <View style={{gap:7}}><Text style={{color:SOFT,fontSize:12.5,fontWeight:'700'}}>{label}</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8,paddingRight:8}}>{children}</ScrollView></View>;}

type Overview={systems:{key:string;label:string;hint:string;count:number;types:string[]}[];has_aftermarket_list:boolean};
type Shop=Found&{brands?:{name:string;count:number}[];total?:number;guide?:{what:string;kinds:{name:string;plain:string}[]}};
const SORTS:[string,string][]=[['type','Kind of part'],['price_low','Price: low first'],['price_high','Price: high first'],['brand','Brand A to Z']];
const FINE='Prices are what each store showed when BAK last checked, and they change. The store’s page has today’s price and stock. Check the fit for your year there before you order.'+' '+PARTNER_NOTE;

const savedUrl=(id:string)=>'/api/saved-parts?bike_id='+id;
/** Parts › Find, laid out like a parts store (2026-11-28 overhaul): shop by area of the bike, real names, prices and the
 *  store buttons on every card, filters and sorting. Riders had called the old list useless. */
export function FindPartCard({bike,offerOn,setOfferOn}:{bike?:Bike;offerOn:boolean;setOfferOn:(on:boolean)=>void}){
 const [q,setQ]=useState(pending),[found,setFound]=useState<Shop|null>(null),[overview,setOverview]=useState<Overview|null>(null),[guideOpen,setGuideOpen]=useState(false),[system,setSystem]=useState(''),[saved,setSaved]=useState<Saved[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [type,setType]=useState(''),[brand,setBrand]=useState(''),[position,setPosition]=useState(''),[sort,setSort]=useState('type'),[factoryOpen,setFactoryOpen]=useState(false);
 const id=bike?.id;
 const search=useCallback(async(text:string)=>{
  if(!id||!text.trim())return;setBusy(true);setNotice('');setSystem('');
  try{setFound(await api<Shop>(`/api/parts/find?bike_id=${id}&q=${encodeURIComponent(text.trim())}`));}catch(e){setNotice(errorText(e));}finally{setBusy(false);}
 },[id]);
 const browse=useCallback(async(sys:string,f:{type?:string;brand?:string;position?:string;sort?:string;offset?:number}={})=>{
  if(!id)return;setBusy(true);setNotice('');
  const qs=[`bike_id=${id}`,`system=${sys}`,'shop=1',`sort=${f.sort??'type'}`,f.type?`type=${encodeURIComponent(f.type)}`:'',f.brand?`brand=${encodeURIComponent(f.brand)}`:'',f.position?`position=${f.position}`:'',f.offset?`offset=${f.offset}`:''].filter(Boolean).join('&');
  try{const r=await api<Shop>('/api/parts/find?'+qs);setFound(prev=>f.offset&&prev?{...r,aftermarket:[...prev.aftermarket,...r.aftermarket]}:r);}catch(e){setNotice(errorText(e));}finally{setBusy(false);}
 },[id]);
 const reset=()=>{setQ('');setFound(null);setSystem('');setNotice('');setFactoryOpen(false);};
 useEffect(()=>{setFound(null);setSaved([]);setSystem('');setOverview(null);if(!id)return;let live=true;
  api<Saved[]>(savedUrl(id)).then(r=>{if(live)setSaved(r);}).catch(()=>{});
  api<Overview>('/api/parts/overview?bike_id='+id).then(r=>{if(live)setOverview(r);}).catch(()=>{if(live)setOverview({systems:[],has_aftermarket_list:false});});
  if(pending){const p=pending;pending='';setQ(p);void search(p);}
  const hear=(text:string)=>{pending='';setQ(text);void search(text);};waiting.add(hear);return()=>{live=false;waiting.delete(hear);};},[id,search]);
 const open=(key:string)=>{setQ('');setFound(null);setSystem(key);setType('');setBrand('');setPosition('');setSort('type');setFactoryOpen(false);void browse(key);};
 const refine=(next:{type?:string;brand?:string;position?:string;sort?:string})=>{const f={type,brand,position,sort,...next};if('type' in next)f.brand='';setType(f.type);setBrand(f.brand);setPosition(f.position);setSort(f.sort);void browse(system,f);};
 async function save(p:FoundPart){
  if(!id)return;setBusy(true);setNotice('');
  try{await api('/api/saved-parts','POST',{bike_id:id,kind:p.kind,brand:p.brand,name:p.name,part_number:p.part_number});setSaved(await api<Saved[]>(savedUrl(id)));}catch(e){setNotice(errorText(e));}finally{setBusy(false);}
 }
 if(!bike)return null;
 const savedKeys=new Set(saved.map(keyOf)),none=!!found&&!found.factory.length&&!found.aftermarket.length;
 const sys=overview?.systems.find(x=>x.key===system)??partSystems.find(x=>x.key===system);
 const results=found?.aftermarket??[],total=found?.total??results.length,searching=!!found&&!system;
 const brands=[...(found?.brands??[])].sort((x,y)=>y.count-x.count||x.name.localeCompare(y.name)).slice(0,40);
 return <View style={{gap:16}}>
  {!system&&<View style={[{flexDirection:'row',alignItems:'center',gap:10,borderRadius:14,paddingHorizontal:14},well]}>
   <Icon name="search" size={18} color={SOFT}/>
   <TextInput value={q} onChangeText={setQ} placeholder="Search by part or brand" placeholderTextColor="#7d8593" returnKeyType="search" autoCorrect={false} onSubmitEditing={()=>void search(q)} accessibilityLabel="Search parts" style={{flex:1,color:colors.text,fontSize:16,paddingVertical:13}}/>
   {(!!q||!!found)&&<Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={reset} hitSlop={10}><Text style={{color:SOFT,fontSize:14,fontWeight:'700'}}>Clear</Text></Pressable>}
  </View>}
  {!!system&&<View style={{gap:10}}>
   <Pressable accessibilityRole="button" onPress={reset} hitSlop={10}><Text style={{color:'#a9c6f7',fontSize:14.5,fontWeight:'700'}}>‹ All parts</Text></Pressable>
   {/* The area is a drop-down too, so a rider moves from brakes to suspension without going back a screen. */}
   {(overview?.systems.length??0)>1?<Drop wide label={`Parts for your ${bike.model_year} ${bike.manufacturer} ${bike.model}`} value={system} options={overview!.systems.map(x=>({value:x.key,label:x.label,count:x.count}))} onChange={open}/>
    :<View style={{gap:4}}><Text accessibilityRole="header" style={{color:colors.text,fontSize:22,...DISPLAY,letterSpacing:0}}>{sys?.label??'Parts'}</Text><Text style={{color:SOFT,fontSize:13.5}}>For your {bike.model_year} {bike.manufacturer} {bike.model}</Text></View>}
  </View>}
  <Notice text={notice} tone={notice?'warn':undefined}/>

  {!system&&!found&&<View style={{gap:14}}>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8,paddingRight:8}}>{QUICK.map(w=><Chip key={w} title={w} on={false} onPress={()=>{setQ(w);void search(w);}}/>)}</ScrollView>
   {overview===null&&<ActivityIndicator color={colors.accent}/>}
   {!!overview&&!overview.systems.length&&<Copy>BAK has no aftermarket list for this exact bike yet. You can still search the factory parts list above.</Copy>}
   {!!overview?.systems.length&&<><SectionLabel text="Shop by area of the bike"/>
    <View style={[{borderRadius:16,overflow:'hidden'},raisedLift]}><RaisedFace radius={16}/>{overview.systems.map((x,i)=><Pressable key={x.key} haptic="tap" accessibilityRole="button" accessibilityLabel={`${x.label}. ${x.count} parts. ${x.types.join(', ')||x.hint}`} onPress={()=>open(x.key)}
     style={({pressed})=>({minHeight:50,paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:12,borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.09)',backgroundColor:pressed?'rgba(255,255,255,0.05)':'transparent'})}>
     <Text numberOfLines={1} style={{flex:1,color:colors.text,fontSize:16,fontWeight:'700'}}>{x.label}</Text><Text style={{color:'#a9c6f7',fontSize:13,fontWeight:'800'}}>{x.count}</Text><Icon name="chevronRight" size={15} color="#6f7480" weight={2}/></Pressable>)}</View></>}
  </View>}

  {!!system&&!!found&&<View style={{gap:14}}>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {(found.types?.length??0)>1&&<Drop label="Kind of part" value={type} options={[{value:'',label:'All kinds',count:found.types!.reduce((n,t)=>n+t.count,0)},...found.types!.map(t=>({value:t.label,label:t.label,count:t.count}))]} onChange={v=>refine({type:v})}/>}
    {brands.length>1&&<Drop label="Brand" value={brand} options={[{value:'',label:'All brands'},...brands.map(b=>({value:b.name,label:b.name,count:b.count}))]} onChange={v=>refine({brand:v})}/>}
    <Drop label="Front or rear" value={position} options={[{value:'',label:'Either'},{value:'front',label:'Front'},{value:'rear',label:'Rear'}]} onChange={v=>refine({position:v})}/>
    <Drop label="Sort by" value={sort} options={SORTS.map(([v,l])=>({value:v,label:l}))} onChange={v=>refine({sort:v})}/>
   </View>
   {(!!type||!!brand||!!position)&&<Pressable accessibilityRole="button" hitSlop={8} onPress={()=>refine({type:'',brand:'',position:''})} style={{alignSelf:'flex-start'}}><Text style={{color:'#a9c6f7',fontSize:13.5,fontWeight:'700'}}>Clear filters</Text></Pressable>}
   {!!found.guide&&!guideOpen&&<Pressable accessibilityRole="button" accessibilityLabel={`${type||'These parts'} in plain words. Opens a short explanation.`} onPress={()=>setGuideOpen(true)} style={({pressed})=>({flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderRadius:14,borderWidth:1,borderColor:'#263250',backgroundColor:'#0f1626',paddingVertical:12,paddingHorizontal:15,opacity:pressed?0.75:1})}><Text style={{color:colors.text,fontSize:15,fontWeight:'700'}}>{type||'These parts'}, in plain words</Text><Text style={{color:'#9db8ff',fontSize:14,fontWeight:'700'}}>Show</Text></Pressable>}
   {!!found.guide&&guideOpen&&<View accessible accessibilityLabel={`${type||'These parts'} in plain words. ${found.guide.what}`} style={{borderRadius:16,borderWidth:1,borderColor:'#263250',backgroundColor:'#0f1626',padding:15,gap:10}}>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'800',flex:1}}>{type||'These parts'}, in plain words</Text><Pressable accessibilityRole="button" hitSlop={10} onPress={()=>setGuideOpen(false)}><Text style={{color:'#9db8ff',fontSize:14,fontWeight:'700'}}>Hide</Text></Pressable></View>
    <Text style={{color:'#cfd6e3',fontSize:14.5,lineHeight:21}}>{found.guide.what}</Text>
    {found.guide.kinds.map(k=><View key={k.name} style={{gap:2}}><Text style={{color:'#a9c6f7',fontSize:14,fontWeight:'800'}}>{k.name}</Text><Text style={{color:'#b9c1cf',fontSize:13.5,lineHeight:19}}>{k.plain}</Text></View>)}
   </View>}
   <Text accessibilityLiveRegion="polite" style={{color:SOFT,fontSize:13.5}}>{busy?'Loading…':`${total} ${total===1?'part':'parts'}`}</Text>
  </View>}
  {busy&&!found&&<ActivityIndicator color={colors.accent}/>}
  {searching&&!none&&<Text style={{color:SOFT,fontSize:13.5}}>{results.length} aftermarket and {found!.factory.length} factory {found!.factory.length===1?'part':'parts'} match</Text>}
  {none&&<Copy>{system?'Nothing on file matches those filters. Clear one and try again.':!found!.has_factory_list&&!found!.has_aftermarket_list?'BAK has no parts list for this exact bike yet, so there is nothing to show.':`Nothing on file for “${found!.query}” on this bike. Try fewer words, like “brake pads” or “chain”.`}</Copy>}

  {results.map(p=><ProductCard key={keyOf(p)} p={p} busy={busy} saved={savedKeys.has(keyOf(p))} onSave={()=>void save(p)}/>)}
  {!!system&&!!found&&total>results.length&&<Pill title={`Show more (${total-results.length} left)`} disabled={busy} onPress={()=>void browse(system,{type,brand,position,sort,offset:results.length})}/>}

  {!!found?.factory.length&&<View style={{gap:10}}>
   <Pressable accessibilityRole="button" accessibilityState={{expanded:factoryOpen||(searching&&!results.length)}} onPress={()=>setFactoryOpen(!factoryOpen)} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:6}}>
    <View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'800'}}>{bike.manufacturer} factory parts</Text><Text style={{color:SOFT,fontSize:13}}>{found.factory.length} from the parts list for your year</Text></View>
    <Icon name={factoryOpen||(searching&&!results.length)?'chevronUp':'chevronDown'} size={18} color={SOFT} weight={2}/></Pressable>
   {(factoryOpen||(searching&&!results.length))&&<>{found.factory.map(p=><FactoryCard key={keyOf(p)} p={p} busy={busy} saved={savedKeys.has(keyOf(p))} onSave={()=>void save(p)}/>)}
    <Text style={{color:SOFT,fontSize:12.5,lineHeight:18}}>One search can list a few versions of a part. Match the part number to the one on your bike, or open Diagrams to see where it sits.</Text></>}
  </View>}

  {!!found&&!none&&<Text style={{color:SOFT,fontSize:12.5,lineHeight:18}}>{FINE}</Text>}
  {!!found&&<View style={{flexDirection:'row',alignItems:'center',gap:12,borderTopWidth:1,borderTopColor:colors.line,paddingTop:12}}>
   <View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:15,fontWeight:'600'}}>Suggest parts in Ask BAK</Text><Text style={{color:colors.muted,fontSize:13}}>One small line, at most once a chat, when an answer says a part needs replacing.</Text></View>
   <Switch value={offerOn} onValueChange={setOfferOn} accessibilityLabel="Suggest parts in Ask BAK"/>
  </View>}
 </View>;
}
function SectionLabel({text}:{text:string}){return <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:18,height:3,borderRadius:2,backgroundColor:colors.accent,transform:[{skewX:'-20deg'}]}}/><Text accessibilityRole="header" style={{color:'#aab1bc',fontSize:13,fontWeight:'700'}}>{text}</Text></View>;}

/** Parts › My list: what the rider saved, with the stores right on each one. */
export function MyPartsList({bike}:{bike?:Bike}){
 const [saved,setSaved]=useState<Saved[]|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const id=bike?.id;
 useEffect(()=>{setSaved(null);if(!id)return;let live=true;api<Saved[]>(savedUrl(id)).then(r=>{if(live)setSaved(r);}).catch(e=>{if(live){setSaved([]);setNotice(errorText(e));}});return()=>{live=false;};},[id]);
 async function remove(s:Saved){
  setBusy(true);setNotice('');
  try{await api(`/api/saved-parts?id=${s.id}`,'DELETE');setSaved(x=>(x??[]).filter(y=>y.id!==s.id));}catch(e){setNotice(errorText(e));}finally{setBusy(false);}
 }
 if(!bike)return null;
 if(!saved)return <ActivityIndicator color={colors.accent}/>;
 return <View style={{gap:12}}>
  <Notice text={notice} tone={notice?'warn':undefined}/>
  {!saved.length&&<View style={{gap:6,paddingVertical:18}}><Text style={{color:colors.text,fontSize:16.5,fontWeight:'700'}}>Nothing saved yet</Text><Text style={{color:SOFT,fontSize:14.5,lineHeight:20}}>Tap Save on any part under Find and it lands here, with the stores that carry it.</Text></View>}
  {saved.map(s=><View key={s.id} style={[{borderRadius:16,padding:15,gap:10},raisedLift]}><RaisedFace radius={16}/>
   <Text numberOfLines={1} style={{color:'#a9c6f7',fontSize:13,fontWeight:'800'}}>{s.kind==='factory'?`${s.brand} factory part`:s.brand}</Text>
   <Text style={{color:colors.text,fontSize:16.5,lineHeight:22,fontWeight:'700'}}>{s.kind==='factory'?tidy(s.name):s.name}</Text>
   <Buy stores={s.stores} part={s}/>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'rgba(255,255,255,0.1)',paddingTop:10}}>{s.part_number?<CopyNumber n={firstNumber(s)}/>:<View/>}
    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${s.name} from my list`} disabled={busy} onPress={()=>void remove(s)} hitSlop={10}><Text style={{color:SOFT,fontSize:14,fontWeight:'800'}}>Remove</Text></Pressable></View>
  </View>)}
  {!!saved.length&&<Text style={{color:SOFT,fontSize:12.5,lineHeight:18}}>{FINE}</Text>}
 </View>;
}

/** Under an Ask BAK answer: the matching parts on file for this bike, each with its store button, and a way to the full
 *  list. Shown only if this bike really has a matching part on file; otherwise nothing. */
export function PartOfferLine({bikeId,query,msg='',answer='',onOpen}:{bikeId:string;query:string;/** the rider's own part question, when the parts come from it */msg?:string;answer?:string;onOpen:(query:string)=>void}){
 const [found,setFound]=useState<Found|null>(null);
 useEffect(()=>{let live=true;setFound(null);api<Found>(`/api/parts/find?bike_id=${bikeId}&${msg?`chat=1&msg=${encodeURIComponent(msg)}`:`q=${encodeURIComponent(query)}`}`).then(r=>{if(live)setFound(r);}).catch(()=>{});return()=>{live=false;};},[bikeId,query,msg]);
 const total=found?found.factory.length+found.aftermarket.length:0;
 if(!found||!total)return null;
 const shown=chatParts(found,answer);
 return <View style={{gap:10,paddingTop:4}}>
  <Text style={{color:SOFT,fontSize:12.5,fontWeight:'700'}}>Parts on file that fit your bike</Text>
  {shown.map(p=>{const stores=[...p.stores].sort((x,y)=>Number(x.in_stock===false)-Number(y.in_stock===false)||(x.how==='listing'?0:1)-(y.how==='listing'?0:1)||(x.price??1e9)-(y.price??1e9)),best=stores[0],n=firstNumber(p);
   return <View key={keyOf(p)} style={[{borderRadius:14,padding:13,gap:8},raisedLift]}><RaisedFace radius={14}/>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}><StorePhoto uri={p.image} size={60}/><View style={{flex:1,gap:2}}><Text numberOfLines={1} style={{color:'#a9c6f7',fontSize:12.5,fontWeight:'800',letterSpacing:0.2}}>{p.kind==='factory'?`${p.brand} factory part`:p.brand}</Text>
     <Text numberOfLines={2} style={{color:colors.text,fontSize:15,lineHeight:20,fontWeight:'700'}}>{tidy(p.name)}</Text></View></View>
    {best?<Buy stores={[best]} part={p}/>:!!n&&<CopyNumber n={n}/>}
   </View>;})}
  <LinkAction muted title={!msg&&total>shown.length?`See all ${total} parts that fit`:'Open the parts finder'} onPress={()=>onOpen(query||found.query)}/>
  <Text style={{color:SOFT,fontSize:12,lineHeight:17}}>Prices are what each store showed when BAK last checked. Check the fit for your year on the store’s page before you order. {PARTNER_NOTE}</Text>
 </View>;
}
