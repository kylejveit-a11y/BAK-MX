import {BIKE_LABELS,BIKE_SIZES,DISCIPLINES,DISCIPLINE_LABELS,NO_FILTER,SKILL_LABELS,SKILL_LEVELS,crewTags,filterCount,type BikeSize,type CrewFilter,type Discipline,type SkillLevel} from '../../../shared/crew';
import {CopyText} from './copy';
import {readProgress} from './localProgress';
import {useRidingArea} from './ridingArea';
import {PageSheet} from './PageSheet';
import {garageModelInfo} from '../../../shared/garage-models';
import {PublicGarage,type PublicBike} from './GarageSharing';
import {RacePlate} from './RacePlate';
import {motion,DISPLAY,LABEL} from './theme';
import {usedLinkTokens} from './appLinks';
import {PART_AREAS,partArea,niceName} from '../../../shared/specs-view';
import {diagramRef,diagramRefs,rowsForRef,rowName,rowDetail,type DiagramRow} from '../../../shared/parts-diagram';
import {PARTNER_NOTE} from '../../../shared/store-partner';
import {Buy} from './FindPart';
import {copyText} from './copy';
import React,{useCallback,useContext,useEffect,useRef,useState} from 'react';
import {useKeyboardHeight} from './Glass';
import {ActivityIndicator,Alert,Animated,Image,KeyboardAvoidingView,Linking,Modal,Platform,ScrollView,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import {Pressable} from './Touch';
import {Raised,RaisedFace,raisedLift} from './Raised';
import {PostClip,PhotoEditSheet,clipLength} from './PostMedia';
import {File as FsFile,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {shareCsv} from './logExport';
import {logFileName,setupLogCsv} from '../../../shared/log-export';
import {bikeLabel} from '../../../shared/tuning-notes';
import {success} from './haptics';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {tap as hTap,select as hSelect} from './haptics';
import {useFocusEffect} from '@react-navigation/native';
import {DateField,rideDays,recentDays} from './DateSheet';
import {AttachedPhotos,PostPhotos} from './PhotoUI';
import {addPhotos,pickImages,pickAndUploadClip,uploadPhoto,type Clip,type Photo} from './photos';
import type {Bike} from '../../../shared/types';
import {COMMUNITY_RULES,EVENT_TYPE_LABELS,POST_CATEGORY_LABELS,SETUP_FIELDS,SETUP_RESULT_LABELS,riderName,eventHostLine,setupDifferences,type Part,type PartAssembly,type PartCatalog,type Post,type PostCategory,type PostComment,type ListedRider,type FoundRider,RIDER_SEARCH_MAKES,NEAR_RADII,NEAR_DEFAULT,milesAway,type Profile,type RideEvent,type RiderRef,type SetupLog,type SetupResult,type ThreadMessage,type ThreadSummary} from '../../../shared/rider-types';
import {setupLogsWithPending} from './HomeBlocks';
import {api,apiQueued} from './api';
import {enablePushAfterReminder} from './push';
import {syncNextEventWidget} from './widgets/sync';
import {TrackReportCard} from './TrackReport';
import {adjusters,beforeYouTune,symptomGuides} from '../../../shared/setup-knowledge';
import {BlueFace,blueLift,onBlueText,Avatar,BackLink,Button,Card,CheckRow,Copy,Eyebrow,Field,Icon,IconAction,type IconName,Notice,Page,SectionHead,Tile,TileGrid,colors,tint,PickChip,usePageBack,PageTitle} from './ui';

/* Native rider surfaces: Community, Events, Messages, Profile, Feedback, Setup log, Parts.
   All data comes from the BAK MX API. Nothing here is sample content. */

const errorText=(e:unknown)=>e instanceof Error?e.message:'Something went wrong. Please try again.';
const when=(iso:string)=>new Date(iso).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const day=(iso:string)=>new Date(iso).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
const options=<T extends string>(labels:Record<T,string>)=>(Object.entries(labels) as [T,string][]).map(([value,label])=>({value,label}));

function Tag({text,tone='info'}:{text:string;tone?:'info'|'good'|'bad'}){
 const palette={info:['#202d40','#364a65','#b6c9e7'],good:['#16261b','#3c6a4a','#bfe3c8'],bad:['#2c191c','#7d424b','#efb5be']}[tone];
 return <View style={{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:6}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:palette[2]}}/><Text style={{color:palette[2],fontSize:12.5,fontWeight:'600'}}>{text}</Text></View>;
}
function Link({title,onPress,danger=false}:{title:string;onPress:()=>void;danger?:boolean}){
 return <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={({pressed})=>({opacity:pressed?0.5:1,paddingVertical:6})}><Text style={{color:danger?'#efb5be':colors.text,fontSize:14,fontWeight:'700'}}>{title}</Text></Pressable>;
}
function Row({children}:{children:React.ReactNode}){return <View style={{flexDirection:'row',flexWrap:'wrap',gap:18,alignItems:'center'}}>{children}</View>;}
function Segments<T extends string>({value,items,onChange}:{value:T;items:{value:T;label:string}[];onChange:(v:T)=>void}){
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}} style={{flexGrow:0}}>{items.map(i=><Pressable key={i.value||'all'} haptic="select" accessibilityRole="button" accessibilityState={{selected:value===i.value}} onPress={()=>onChange(i.value)} style={{paddingVertical:8,marginRight:10,borderBottomWidth:2,borderBottomColor:value===i.value?colors.text:'transparent'}}><Text style={{color:value===i.value?colors.text:colors.muted,fontSize:14,fontWeight:'600'}}>{i.label}</Text></Pressable>)}</ScrollView>;
}

/** RSVP: a picked answer looks picked (bike-color edge and a check), the same as every other pick in the app. */
function RsvpButton({on,title,onPress}:{on:boolean;title:string;onPress:()=>void}){
 return <Pressable haptic="select" accessibilityRole="button" accessibilityState={{selected:on}} onPress={onPress} style={({pressed})=>[{flex:1,minHeight:48,borderRadius:24,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},raisedLift,pressed&&{transform:[{translateY:1}]}]}>
  {({pressed})=><><RaisedFace radius={24} pressed={pressed}/>{on&&<View pointerEvents="none" style={[StyleSheet.absoluteFill,{borderRadius:24,borderWidth:1.5,borderColor:colors.accent,backgroundColor:tint(0.14)}]}/>}{on&&<Icon name="check" size={15} color={colors.accent} weight={2.4}/>}<Text style={{color:colors.text,fontSize:15,fontWeight:on?'800':'600'}}>{title}</Text></>}
 </Pressable>;
}
/** Single choice as a row of pills: every option visible, one tap. */
export function Choices<T extends string>({label,value,items,onChange,disabled=false}:{label:string;value:T;items:{value:T;label:string}[];onChange:(v:T)=>void;disabled?:boolean}){
 // Same finish as the segmented controls: the chosen pill is lifted steel with a check, the rest quiet outlines.
 return <View style={{gap:8}}><Text style={{color:'#adb5c1',fontSize:12.5,fontWeight:'600'}}>{label}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{items.map(i=>{const on=i.value===value;return <PickChip key={i.value} radio label={i.label} on={on} disabled={disabled} onPress={()=>onChange(i.value)}/>;})}</View></View>;
}
/** Tap-to-start row: an open line with a plus, not a box. */
/** The row's bottom line doubles as the top line of the card under it, so the two never stack into a pair of lines. */
export function StartRow({icon,title,detail,onPress}:{icon:IconName;title:string;detail?:string;onPress:()=>void}){return <TileGrid><Tile icon={icon} title={title} detail={detail} trailing="plus" onPress={onPress}/></TileGrid>;}
export function FormHead({title,onCancel}:{title:string;onCancel:()=>void}){return <SectionHead title={title} action="Cancel" onAction={onCancel}/>;}

function useProfile(){
 const [profile,setProfile]=useState<Profile|null|undefined>(undefined),[error,setError]=useState('');
 // A failed request is not "no profile": the profile stays as it was (unknown on first load) and the error is reported.
 const load=useCallback(async()=>{try{setProfile(await api<Profile|null>('/api/profile'));setError('');}catch(e){setError(errorText(e));}},[]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 return {profile,setProfile,profileError:error,reloadProfile:load};
}

/* ------------------------------------------------------------------ Profile */
export function ProfileEditor({profile,onSaved,quick=false}:{profile:Profile|null;onSaved:(p:Profile)=>void;quick?:boolean}){
 const [handle,setHandle]=useState(profile?.handle??''),[name,setName]=useState(profile?.display_name??readProgress<string>('device','apple-name','')),[location,setLocation]=useState(profile?.location??''),[riding,setRiding]=useState(profile?.riding_class??''),[bio,setBio]=useState(profile?.bio??''),[number,setNumber]=useState(profile?.race_number??''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[agreed,setAgreed]=useState(false);
 useEffect(()=>{setHandle(profile?.handle??'');setName(profile?.display_name??'');setLocation(profile?.location??'');setRiding(profile?.riding_class??'');setBio(profile?.bio??'');setNumber(profile?.race_number??'');},[profile?.user_id,profile?.updated_at]);
 async function save(){
  if(busy)return;setBusy(true);setNotice('');
  try{if(!/^[A-Za-z0-9_]{3,24}$/.test(handle.trim()))throw new Error('Handle must be 3–24 letters, numbers or underscores.');if(!profile&&!agreed)throw new Error('Agree to the community rules to create your profile.');onSaved(await api<Profile>('/api/profile','PUT',{handle:handle.trim().toLowerCase(),display_name:name,location,riding_class:riding,bio,race_number:number.trim(),...(profile?{}:{accept_rules:true})}));setNotice('Profile saved.');}
  catch(e){setNotice(errorText(e));}finally{setBusy(false);}
 }
 return <View style={{gap:12}}>
  {!profile&&!quick&&<Copy>Pick a handle so other riders know who they’re talking to. You can change it later.</Copy>}
  <Field editable={!busy} label="Handle" placeholder="e.g. moto_kyle" value={handle} onChangeText={setHandle} maxLength={24} autoCorrect={false}/>
  <Field editable={!busy} label="Display name" placeholder="The name riders see" value={name} onChangeText={setName} maxLength={60} autoCapitalize="words"/>
  {!quick&&<Field editable={!busy} label="Home area" placeholder="e.g. Tampa, FL" value={location} onChangeText={setLocation} maxLength={80} autoCapitalize="words"/>}
  {!quick&&<Field editable={!busy} label="Class / riding" placeholder="e.g. Vet 35+, 450 C" value={riding} onChangeText={setRiding} maxLength={60}/>}
  {!quick&&<Field editable={!busy} label="Race number" placeholder="e.g. 36" value={number} onChangeText={t=>setNumber(t.replace(/[^0-9]/g,'').slice(0,3))} keyboardType="number-pad" maxLength={3}/>}
  {!quick&&<Field editable={!busy} label="About" placeholder="What you ride, where, what you’re working on" value={bio} onChangeText={setBio} maxLength={500} multiline autoCapitalize="sentences"/>}
  {!profile&&<View style={{gap:8,paddingTop:8}}><Text style={{color:'#9aa2ae',fontSize:11.5,fontWeight:'600',letterSpacing:1}}>COMMUNITY RULES</Text>{COMMUNITY_RULES.map((r,i)=><Copy key={i}>• {r}</Copy>)}<CheckRow label="I agree to the community rules" checked={agreed} onPress={()=>setAgreed(!agreed)}/><Text style={{color:colors.muted,fontSize:13,lineHeight:18}}>A new bike shows on your profile unless you turn that off: Garage, Photos, “Show this bike on my profile”.</Text></View>}
  <Notice text={notice}/>
  <Button disabled={busy} title={busy?'Saving…':profile?'Save profile':'Create profile'} onPress={()=>void save()}/>
 </View>;
}
function NeedsProfile({onSaved}:{onSaved:(p:Profile)=>void}){return <Card><Copy strong>Set up your rider profile</Copy><ProfileEditor profile={null} onSaved={onSaved}/></Card>;}
/** Browse first, join in later: reading Community and Events needs nothing; liking, commenting, posting, RSVPing or
 *  messaging opens this sheet once to pick a handle, then the rider carries on. */
function JoinSheet({visible,onClose,onSaved,why}:{visible:boolean;onClose:()=>void;onSaved:(p:Profile)=>void;why:string}){
 return <PageSheet visible={visible} animationType="slide" onRequestClose={onClose}>
  <Page title="">
   <View style={{gap:6,paddingTop:4}}>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{color:'#9aa2ae',fontWeight:'800',letterSpacing:2,fontSize:11}}>ONE QUICK STEP</Text><Pressable accessibilityRole="button" hitSlop={10} onPress={onClose}><Text style={{color:colors.muted,fontSize:15}}>Not now</Text></Pressable></View>
    <Text style={{color:colors.text,fontSize:21,...DISPLAY,letterSpacing:0}}>Pick your rider handle</Text>
    <Copy>{why} pick a handle first. Other riders see your handle and name. Everything else on your profile is optional and can wait.</Copy>
   </View>
   <ProfileEditor quick profile={null} onSaved={p=>{onSaved(p);onClose();}}/>
  </Page>
 </PageSheet>;
}

/** The profile could not be read (no signal, server down): say so and offer a retry. Never the set-up form, which is for a rider who has none. */
function ProfileUnavailable({error,onRetry}:{error:string;onRetry:()=>void}){return <><Notice text={error}/><Button secondary title="Retry" onPress={onRetry}/></>;}
/** The profile sits on the same raised panel as the Account groups under it. */
function ProfileShell({children}:{children:React.ReactNode}){return <Raised radius={20}><View style={{padding:16,gap:14}}>{children}</View></Raised>;}
export function ProfileCard(){
 const {profile,setProfile,profileError}=useProfile();
 const [editing,setEditing]=useState(false),[photoBusy,setPhotoBusy]=useState(false),[photoNote,setPhotoNote]=useState('');
 async function changePhoto(){if(!profile)return;setPhotoNote('');try{const picked=await addPhotos('avatar',{square:true,title:'Profile photo'});if(!picked.length)return;setPhotoBusy(true);const saved=await api<Profile>('/api/profile','PUT',{handle:profile.handle,display_name:profile.display_name,bio:profile.bio,location:profile.location,riding_class:profile.riding_class,avatar_photo_id:picked[0].id});setProfile(saved);}catch(e){setPhotoNote(errorText(e));}finally{setPhotoBusy(false);}}
 const [blocks,setBlocks]=useState<{blocked_id:string;created_at:string}[]>([]);
 useFocusEffect(useCallback(()=>{api<{blocked_id:string;created_at:string}[]>('/api/blocks').then(setBlocks).catch(()=>setBlocks([]));},[]));
 // While the profile loads, hold its space so the rest of Account doesn't jump down when it arrives.
 if(profile===undefined)return <ProfileShell><View accessibilityLabel="Loading your profile" style={{flexDirection:'row',alignItems:'center',gap:14}}><View style={{width:56,height:56,borderRadius:28,backgroundColor:'#15181e'}}/><View style={{flex:1,gap:8}}><View style={{width:'55%',height:16,borderRadius:5,backgroundColor:'#15181e'}}/><View style={{width:'80%',height:12,borderRadius:4,backgroundColor:'#121519'}}/></View></View></ProfileShell>;
 return <ProfileShell>{profile?<View style={{flexDirection:'row',alignItems:'center',gap:14}}><Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" disabled={photoBusy} onPress={()=>void changePhoto()}><Avatar name={riderName(profile)} uri={profile.avatar_url} size={56}/><View style={{position:'absolute',right:-2,bottom:-2,width:24,height:24,borderRadius:12,alignItems:'center',justifyContent:'center',...blueLift}}><BlueFace radius={12}/>{photoBusy?<ActivityIndicator size="small" color="#ffffff"/>:<Icon name="camera" size={12} color="#ffffff" weight={2.2}/>}</View></Pressable><View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:20,fontWeight:'800'}}>{riderName(profile)}</Text><Text style={{color:'#adb5c1',fontSize:13.5}}>@{profile.handle}{profile.location?' · '+profile.location:''}{profile.riding_class?' · '+profile.riding_class:''}</Text></View><Pressable accessibilityRole="button" hitSlop={10} onPress={()=>setEditing(!editing)}><Text style={{color:editing?colors.muted:colors.text,fontWeight:'700',fontSize:15}}>{editing?'Cancel':'Edit'}</Text></Pressable></View>:<Copy strong>Rider profile</Copy>}{!!profile?.bio&&!editing&&<Text style={{color:colors.text,fontSize:15,lineHeight:22}}>{profile.bio}</Text>}<Notice text={profileError||photoNote}/>{(!profile||editing)&&<ProfileEditor profile={profile} onSaved={p=>{setProfile(p);setEditing(false);}}/>}
  {blocks.length>0&&<View style={{gap:8}}><Copy strong>Blocked riders</Copy>{blocks.map(b=><Row key={b.blocked_id}><Copy>Blocked {day(b.created_at)}</Copy><Link title="Unblock" onPress={()=>void api('/api/blocks?user_id='+b.blocked_id,'DELETE').then(()=>setBlocks(old=>old.filter(x=>x.blocked_id!==b.blocked_id))).catch(()=>{})}/></Row>)}</View>}
 </ProfileShell>;
}
export function FeedbackCard({bike,bare=false}:{bike?:Bike;bare?:boolean}){
 const [category,setCategory]=useState('missing_data'),[body,setBody]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 async function send(){if(busy||!body.trim())return;setBusy(true);setNotice('');try{await api('/api/feedback','POST',{category,body,context:{client:'native',bike:bike?`${bike.model_year} ${bike.manufacturer} ${bike.model}`:null}});setBody('');setNotice('Thanks — we read every one.');}catch(e){setNotice(errorText(e));}finally{setBusy(false);}}
 const Wrap=bare?View:Card;
 return <Wrap style={bare?{gap:12}:undefined}>{!bare&&<Copy strong>Tell us what’s missing or wrong</Copy>}<Copy>A wrong answer, a missing spec for your bike, a bug, an idea. Be specific; it gets read.</Copy>
  <Choices disabled={busy} label="About" value={category} items={[{value:'answer_quality',label:'An answer'},{value:'missing_data',label:'Missing data'},{value:'bug',label:'Something broken'},{value:'idea',label:'An idea'},{value:'other',label:'Other'}]} onChange={setCategory}/>
  <Field editable={!busy} label="Details" placeholder="What happened, on which bike, and what you expected" value={body} onChangeText={setBody} multiline maxLength={4000} autoCapitalize="sentences"/>
  <Notice text={notice}/><Button disabled={busy||!body.trim()} title={busy?'Sending…':'Send feedback'} onPress={()=>void send()}/></Wrap>;
}

/* ------------------------------------------------------------------ Report / block */
function RiderActions({rider,target,onBlocked,onMessage}:{rider:RiderRef;target:{type:'post'|'comment'|'event'|'message'|'profile';id:string};onBlocked:()=>void;onMessage?:(r:RiderRef)=>void}){
 const [reporting,setReporting]=useState(false),[reason,setReason]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 async function report(){if(busy||!reason.trim())return;setBusy(true);try{await api('/api/reports','POST',{target_type:target.type,target_id:target.id,reason});setReporting(false);setReason('');setNotice('Report received. We review reports and remove content that breaks the rules.');}catch(e){setNotice(errorText(e));}finally{setBusy(false);}}
 const block=()=>Alert.alert(`Block ${riderName(rider)}?`,'You won’t see their posts, events or messages, and they won’t see yours.',[{text:'Cancel',style:'cancel'},{text:'Block',style:'destructive',onPress:()=>void api('/api/blocks?user_id='+rider.user_id,'PUT').then(onBlocked).catch(e=>setNotice(errorText(e)))}]);
 return <View style={{gap:8}}>
  <Row>{onMessage&&<IconAction icon="messages" label="Message" onPress={()=>onMessage(rider)}/>}<IconAction icon="more" label="More" onPress={()=>Alert.alert(riderName(rider),undefined,[{text:'Report',onPress:()=>setReporting(true)},{text:'Block',style:'destructive',onPress:block},{text:'Cancel',style:'cancel'}])}/></Row>
  {reporting&&<><Field label="What’s wrong with this?" value={reason} onChangeText={setReason} multiline maxLength={1000} autoCapitalize="sentences"/><Button secondary disabled={busy||!reason.trim()} title="Send report" onPress={()=>void report()}/></>}
  <Notice text={notice}/>
 </View>;
}

/* ------------------------------------------------------------------ Community */
const ago=(iso:string)=>{const m=Math.round((Date.now()-new Date(iso).getTime())/60000);if(m<1)return 'now';if(m<60)return m+'m';const h=Math.round(m/60);if(h<24)return h+'h';const d=Math.round(h/24);if(d<7)return d+'d';return new Date(iso).toLocaleDateString([],{month:'short',day:'numeric'});};
const FILTERS:{value:PostCategory|'';label:string}[]=[{value:'',label:'All'},{value:'build',label:'Builds'},{value:'setup_question',label:'Setup questions'},{value:'ride_plan',label:'Ride plans'},{value:'general',label:'General'}];

/** Community: a feed first. One-line composer, small filters, then posts that use the full width. */
/** Share a post out of the app. Your own post goes as yours, caption plus the first photo, so it lands in Instagram,
 *  Facebook, TikTok or Messages ready to post. Someone else's post is shared as theirs, text only. */
async function sharePost(p:Post){
 const caption=p.mine?p.body:`${riderName(p.author)} on BAK MX:\n\n${p.body}`,photo=p.mine?(p.video?{url:p.video.url,ext:'mp4',mime:'video/mp4'}:p.photos?.[0]?{url:p.photos[0].url,ext:'jpg',mime:'image/jpeg'}:undefined):undefined;
 try{
  if(photo){
   const file=await FsFile.downloadFileAsync(photo.url,new FsFile(Paths.cache,`bak-mx-post-${p.id}.${photo.ext}`),{idempotent:true});
   if(Platform.OS==='ios'){await Share.share({url:file.uri,message:caption});return;}
   // Android shares one file at a time: the caption goes first so it can be pasted, then the photo.
   await Share.share({message:caption});if(await Sharing.isAvailableAsync())await Sharing.shareAsync(file.uri,{mimeType:photo.mime});return;
  }
  await Share.share({message:caption});
 }catch{Alert.alert('Could not share','Try again in a moment.');}
}
export function CommunityScreen({bike,onMessage,draft,draftToken,showRider,showRiderToken}:{bike?:Bike;onMessage:(r:RiderRef)=>void;draft?:{category:PostCategory;body:string;photoIds?:string[]};draftToken?:string;showRider?:string;showRiderToken?:string}){
 const {profile,setProfile,profileError,reloadProfile}=useProfile();
 const [posts,setPosts]=useState<Post[]>([]),[filter,setFilter]=useState<PostCategory|''>(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[composing,setComposing]=useState(false),[open,setOpen]=useState(''),[viewing,setViewing]=useState(''),[reporting,setReporting]=useState(''),[reason,setReason]=useState(''),[likers,setLikers]=useState<{title:string;path:string}|null>(null);
 // A post Ask BAK drafted opens in the composer; the rider still checks it and taps Post.
 useEffect(()=>{if(draftToken&&draft)setComposing(true);},[draftToken]);
 // From a "started following you" notification: that rider's profile.
 useEffect(()=>{if(!showRider||!showRiderToken||usedLinkTokens.has(showRiderToken))return;usedLinkTokens.add(showRiderToken);setViewing(showRider);},[showRiderToken]);
 const run=useRef(0);
 const [scope,setScope]=useState<'all'|'following'>('all'),[finding,setFinding]=useState(false);
 const [near,setNear]=useState(0);const area=useRidingArea(true);
 const toggleNear=async()=>{if(near){setNear(0);return;}if(await area.ensure())setNear(NEAR_DEFAULT);};
 const load=useCallback(async()=>{const mine=++run.current;setLoading(true);try{const params=[filter?'category='+filter:'',scope==='following'?'scope=following':'',near?'near='+near:''].filter(Boolean).join('&');const data=await api<Post[]>('/api/posts'+(params?'?'+params:''));if(mine===run.current){setPosts(data);setNotice('');}}catch(e){if(mine===run.current)setNotice(errorText(e));}finally{if(mine===run.current)setLoading(false);}},[filter,scope,near]);
 useFocusEffect(useCallback(()=>{if(profile!==undefined)void load();},[load,profile===undefined,profile?.user_id]));
 async function like(p:Post){hSelect();setPosts(old=>old.map(x=>x.id===p.id?{...x,liked:!p.liked,like_count:p.like_count+(p.liked?-1:1)}:x));try{await api('/api/likes?post_id='+p.id,p.liked?'DELETE':'PUT');}catch(e){setNotice(errorText(e));void load();}}
 async function report(p:Post){if(!reason.trim())return;try{await api('/api/reports','POST',{target_type:'post',target_id:p.id,reason});setReporting('');setReason('');setNotice('Report received. We review reports and remove posts that break the rules.');}catch(e){setNotice(errorText(e));}}
 const [joinWhy,setJoinWhy]=useState('');
 /** Run fn if the rider has a profile; otherwise ask for a handle first. */
 const join=(why:string,fn:()=>void)=>{if(profile)fn();else setJoinWhy(why);};
 function more(p:Post){
  const block=()=>Alert.alert(`Block ${riderName(p.author)}?`,'You won’t see their posts, events or messages, and they won’t see yours.',[{text:'Cancel',style:'cancel'},{text:'Block',style:'destructive',onPress:()=>void api('/api/blocks?user_id='+p.user_id,'PUT').then(()=>setPosts(old=>old.filter(x=>x.user_id!==p.user_id))).catch(e=>setNotice(errorText(e)))}]);
  if(p.mine)Alert.alert('Your post',undefined,[{text:'Delete post',style:'destructive',onPress:()=>void api('/api/posts?id='+p.id,'DELETE').then(load).catch(e=>setNotice(errorText(e)))},{text:'Cancel',style:'cancel'}]);
  else Alert.alert(riderName(p.author),undefined,[{text:'Message',onPress:()=>join('To message riders,',()=>onMessage(p.author))},{text:'View profile',onPress:()=>setViewing(p.user_id)},{text:'Report post',onPress:()=>{setReporting(p.id);setReason('');}},{text:'Block',style:'destructive',onPress:()=>join('To block riders,',block)},{text:'Cancel',style:'cancel'}]);
 }
 if(viewing)return <RiderProfileView riderId={viewing} onBack={()=>setViewing('')} onMessage={r=>{setViewing('');onMessage(r);}}/>;
 if(profileError&&!profile)return <Page title="Community"><Copy>Builds, setup questions and ride plans from riders on gas MX bikes.</Copy><ProfileUnavailable error={profileError} onRetry={()=>void reloadProfile()}/></Page>;
 if(profile===undefined)return <Page title="Community"><Copy>Loading…</Copy></Page>;
 return <Page title="">
  <View style={{gap:14}}>
   <PageTitle>Community</PageTitle>
   <Pressable accessibilityRole="button" accessibilityLabel="Start a post" onPress={()=>join('To post,',()=>setComposing(true))} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,opacity:pressed?0.7:1})}>
    {profile?<Avatar name={riderName(profile)} uri={profile.avatar_url} size={38}/>:<Avatar name="?" size={38}/>}
    <View style={{flex:1,borderWidth:1,borderColor:'#2f3540',borderRadius:22,paddingHorizontal:16,paddingVertical:11}}><Text style={{color:'#adb5c1',fontSize:15}}>What’s on the bike?</Text></View>
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Find riders to follow" onPress={()=>setFinding(true)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:10,opacity:pressed?0.7:1,borderWidth:1,borderColor:'#2f3540',borderRadius:14,paddingHorizontal:14,paddingVertical:12})}>
    <Icon name="search" size={18} color={colors.accent}/><View style={{flex:1}}><Text style={{color:colors.text,fontSize:15,fontWeight:'700'}}>Find riders</Text><Text style={{color:'#adb5c1',fontSize:12.5}}>Search by name, town, class or bike, and follow them</Text></View><Icon name="chevronRight" size={16} color="#adb5c1"/>
   </Pressable>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}} style={{flexGrow:0,marginHorizontal:-20}}>
    <View style={{width:12}}/><PickChip small label="Following" on={scope==='following'} onPress={()=>setScope(v=>v==='following'?'all':'following')}/><PickChip small label="Near me" on={!!near} onPress={()=>void toggleNear()}/>{FILTERS.map(f=>{const on=filter===f.value;return <PickChip key={f.label} small label={f.label} on={on} onPress={()=>setFilter(f.value)}/>;})}<View style={{width:12}}/>
   </ScrollView>
  </View>
  {!!near&&<NearBar miles={near} onMiles={setNear} onUpdate={()=>void area.update().then(ok=>{if(ok)void load();})} onRemove={()=>void area.remove().then(ok=>{if(ok)setNear(0);})}/>}
  <Notice text={notice}/>
  {loading&&!posts.length&&<SkeletonList kind="post"/>}
  {!loading&&!posts.length&&<View style={{paddingVertical:40,alignItems:'center',gap:10}}><Icon name="riders" size={40} color="#7d8593" bg="#060609"/><Text style={{color:colors.text,fontSize:18,fontWeight:'800'}}>{near?`No posts within ${near} miles yet`:scope==='following'?'No posts from riders you follow':'Nothing here yet'}</Text><Text style={{color:'#adb5c1',fontSize:14,textAlign:'center'}}>{near?'Riders show up here once they set their riding area too.':scope==='following'?'Follow riders to see their posts here.':'Be the first to post a build, a setup question or a ride plan.'}</Text>{!!near&&near<250&&<LinkActionLite title={`Widen to ${NEAR_RADII[NEAR_RADII.indexOf(near as typeof NEAR_RADII[number])+1]} miles`} onPress={()=>setNear(NEAR_RADII[NEAR_RADII.indexOf(near as typeof NEAR_RADII[number])+1])}/>}{scope==='following'&&<LinkActionLite title="Find riders" onPress={()=>setFinding(true)}/>}</View>}
  <View style={{marginHorizontal:-20}}>{posts.map(p=><PostView key={p.id} p={p} open={open===p.id} onOpen={()=>setOpen(open===p.id?'':p.id)} onLike={()=>join('To like posts,',()=>void like(p))} onMore={()=>more(p)} canWrite={!!profile} onJoin={why=>setJoinWhy(why)} onRider={()=>setViewing(p.user_id)} onRiderId={setViewing} onLikers={path=>setLikers({title:'Liked by',path})} onCount={n=>setPosts(old=>old.map(x=>x.id===p.id?{...x,comment_count:n}:x))}
   report={reporting===p.id?<View style={{gap:10,paddingHorizontal:20}}><Field label="What’s wrong with this post?" value={reason} onChangeText={setReason} multiline maxLength={1000} autoCapitalize="sentences"/><View style={{flexDirection:'row',gap:22}}><LinkActionLite title="Send report" onPress={()=>void report(p)}/><LinkActionLite muted title="Cancel" onPress={()=>setReporting('')}/></View></View>:null}/>)}</View>
  <RiderListSheet list={likers} onClose={()=>setLikers(null)} onRider={id=>{setLikers(null);setViewing(id);}}/>
  <FindRidersSheet visible={finding} onClose={()=>{setFinding(false);if(scope==='following')void load();}} onRider={id=>{setFinding(false);setViewing(id);}}/>
  <JoinSheet visible={!!joinWhy} why={joinWhy} onClose={()=>setJoinWhy('')} onSaved={setProfile}/>
  {profile&&<ComposeSheet key={draftToken??'new'} visible={composing} profile={profile} bike={bike} seed={draftToken?draft:undefined} onClose={()=>setComposing(false)} onPosted={()=>{setComposing(false);void load();}}/>}
 </Page>;
}
function LinkActionLite({title,onPress,muted=false}:{title:string;onPress:()=>void;muted?:boolean}){return <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress}><Text style={{color:muted?'#adb5c1':colors.accent,fontSize:15,fontWeight:'700'}}>{title}</Text></Pressable>;}

function PostView({p,open,onOpen,onLike,onMore,onRider,onRiderId,onLikers,onCount,report,canWrite=true,onJoin}:{p:Post;open:boolean;onOpen:()=>void;onLike:()=>void;onMore:()=>void;onRider:()=>void;onRiderId:(id:string)=>void;onLikers:(path:string)=>void;onCount:(n:number)=>void;report:React.ReactNode;canWrite?:boolean;onJoin?:(why:string)=>void}){
 const [full,setFull]=useState(false),long=p.body.length>320||p.body.split('\n').length>6;
 return <View>
  {/* A solid band between posts, so where one ends and the next starts is never in doubt. */}
  <View accessibilityElementsHidden importantForAccessibility="no" style={{height:10,backgroundColor:'#12151b',borderTopWidth:StyleSheet.hairlineWidth,borderBottomWidth:StyleSheet.hairlineWidth,borderTopColor:'rgba(255,255,255,0.10)',borderBottomColor:'rgba(0,0,0,0.8)'}}/>
  <View style={{paddingTop:18,paddingBottom:14,gap:12}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:20}}>
   <Pressable accessibilityRole="button" accessibilityLabel={'View '+riderName(p.author)} onPress={onRider}><Avatar name={riderName(p.author)} uri={p.author.avatar_url} size={42}/></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel={'View '+riderName(p.author)} onPress={onRider} style={{flex:1,gap:2}}>
    <Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>{riderName(p.author)} <Text style={{color:'#9aa2ae',fontWeight:'500'}}>· {ago(p.created_at)}</Text></Text>
    {(()=>{const cat=POST_CATEGORY_LABELS[p.category as keyof typeof POST_CATEGORY_LABELS]??'',where=p.bike_label||p.author.location||'';
     // No stray dot when a post has no known category or no bike/place.
     return cat||where?<Text numberOfLines={1} style={{color:'#adb5c1',fontSize:12.5}}>{cat?<Text style={{color:colors.text,fontWeight:'700'}}>{cat}</Text>:null}{cat&&where?' · ':''}{where}</Text>:null;})()}
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="More options" hitSlop={12} onPress={onMore}><Icon name="more" size={22} color="#adb5c1"/></Pressable>
  </View>
  <Pressable onPress={long?()=>setFull(!full):undefined} style={{paddingHorizontal:20}} disabled={!long}>
   <CopyText numberOfLines={full||!long?undefined:6} style={{color:colors.text,fontSize:16.5,lineHeight:25}}>{p.body}</CopyText>
   {long&&<Text style={{color:'#adb5c1',fontSize:14,fontWeight:'600',marginTop:4}}>{full?'Show less':'See more'}</Text>}
  </Pressable>
  {p.video&&<PostClip video={p.video}/>}
  {!!p.photos?.length&&<PostPhotos photos={p.photos}/>}
  {report}
  <View style={{flexDirection:'row',alignItems:'center',gap:22,paddingHorizontal:20}}>
   <Pressable accessibilityRole="button" haptic={false} accessibilityLabel={p.liked?'Unlike':'Like'} accessibilityState={{selected:p.liked}} hitSlop={8} onPress={onLike} style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name={p.liked?'heartOn':'heart'} size={23} color={p.liked?'#e8607a':colors.text}/></Pressable>{p.like_count>0&&<Pressable accessibilityRole="button" accessibilityLabel="See who liked this" hitSlop={8} onPress={()=>onLikers('/api/likes?post_id='+p.id)} style={{marginLeft:-14}}><Text style={{color:colors.text,fontSize:14,fontWeight:'600'}}>{p.like_count===1?'1 like':p.like_count+' likes'}</Text></Pressable>}
   <Pressable accessibilityRole="button" accessibilityLabel="Comments" hitSlop={8} onPress={onOpen} style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name="comment" size={22} color={colors.text}/>{p.comment_count>0&&<Text style={{color:colors.text,fontSize:14,fontWeight:'600'}}>{p.comment_count}</Text>}</Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Share" hitSlop={8} onPress={()=>void sharePost(p)}><Icon name="share" size={22} color={colors.text}/></Pressable>
  </View>
  {!open&&p.comment_count>0&&<Pressable onPress={onOpen} style={{paddingHorizontal:20}}><Text style={{color:'#adb5c1',fontSize:14}}>View {p.comment_count===1?'1 comment':`all ${p.comment_count} comments`}</Text></Pressable>}
  {open&&<Comments postId={p.id} onCount={onCount} onLikers={onLikers} onRiderId={onRiderId} canWrite={canWrite} onJoin={onJoin}/>}
  </View>
 </View>;
}

function ComposeSheet({visible,profile,bike,seed,onClose,onPosted}:{visible:boolean;profile:Profile;bike?:Bike;seed?:{category:PostCategory;body:string;photoIds?:string[]};onClose:()=>void;onPosted:()=>void}){
 const insets=useSafeAreaInsets(),kb=useKeyboardHeight();
 const [category,setCategory]=useState<PostCategory>(seed?.category??'setup_question'),[body,setBody]=useState(seed?.body??''),[tagBike,setTagBike]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[photos,setPhotos]=useState<Photo[]>([]),[uploading,setUploading]=useState(0),[clip,setClip]=useState<Clip|null>(null),[clipStage,setClipStage]=useState(''),[editing,setEditing]=useState<Photo|null>(null);
 useEffect(()=>{const ids=seed?.photoIds??[];if(!ids.length)return;let live=true;api<Photo[]>('/api/photos?ids='+ids.join(',')).then(p=>{if(live)setPhotos(p.slice(0,4));}).catch(()=>{});return()=>{live=false};},[seed?.photoIds?.join(',')]);
 const ready=!!body.trim()&&!busy&&!uploading&&!clipStage;
 async function publish(){if(!ready)return;setBusy(true);setNotice('');try{await api('/api/posts','POST',{category,body,bike_label:tagBike&&bike?`${bike.model_year} ${bike.manufacturer} ${bike.model}`:'',photo_ids:photos.map(p=>p.id),video_id:clip?.id??null});setBody('');setPhotos([]);setClip(null);success();onPosted();}catch(e){setNotice(errorText(e));}finally{setBusy(false);}}
 async function add(source:'camera'|'library'){
  const room=4-photos.length;if(room<1)return;
  try{const picked=await pickImages(source,room);if(!picked.length)return;setUploading(picked.length);
   for(const a of picked){const p=await uploadPhoto(a,'post');setPhotos(old=>[...old,p]);setUploading(n=>Math.max(0,n-1));}}
  catch(e){setNotice(errorText(e));}finally{setUploading(0);}
 }
 const hint={build:'What you did to the bike and how it turned out',setup_question:'What the bike is doing, where, and what you’ve tried',ride_plan:'Where, when, and who should come',general:'What’s on your mind'}[category];
 const tool=(icon:'camera'|'image',label:string,onPress:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={photos.length>=4||!!uploading} onPress={onPress} hitSlop={8} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:7,paddingVertical:8,paddingHorizontal:4,opacity:photos.length>=4||uploading?0.35:pressed?0.6:1})}><Icon name={icon} size={23} color={colors.text}/><Text style={{color:colors.text,fontSize:14,fontWeight:'600'}}>{label}</Text></Pressable>;
 return <PageSheet visible={visible} animationType="slide" onRequestClose={onClose}>
  {/* A page sheet sits below the status bar, so KeyboardAvoidingView under-measures it and the keyboard covered the photo
      buttons. The sheet's bottom is the screen's bottom: lift the content by exactly the keyboard's height instead. */}
  <View style={{flex:1,backgroundColor:colors.bg,paddingBottom:Platform.OS==='ios'?kb:0}}>
   <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingTop:Platform.OS==='ios'?14:insets.top+10,paddingBottom:12}}>
    <Pressable accessibilityRole="button" hitSlop={10} onPress={onClose} style={{flex:1}}><Text style={{color:'#b2b9c4',fontSize:16}}>Cancel</Text></Pressable>
    <Text style={{color:colors.text,fontSize:17,fontWeight:'800'}}>New post</Text>
    <View style={{flex:1,alignItems:'flex-end'}}><Pressable accessibilityRole="button" accessibilityState={{disabled:!ready}} disabled={!ready} onPress={()=>void publish()} style={({pressed})=>[{backgroundColor:ready?'transparent':'#16191f',borderRadius:18,paddingHorizontal:18,paddingVertical:8},ready&&blueLift,pressed&&{transform:[{translateY:1}]}]}>{({pressed})=><>{ready&&<BlueFace radius={18} pressed={pressed}/>}{busy?<ActivityIndicator size="small" color="#ffffff"/>:<Text style={[{color:ready?'#ffffff':'#7d8593',fontWeight:'800',fontSize:15},ready&&onBlueText]}>Post</Text>}</>}</Pressable></View>
   </View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:20,paddingBottom:24,gap:16}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
     <Avatar name={riderName(profile)} uri={profile.avatar_url} size={44}/>
     <View style={{flex:1,gap:6}}>
      <Text style={{color:colors.text,fontSize:16,fontWeight:'700'}}>{riderName(profile)}</Text>
      {bike&&<Pressable haptic="select" accessibilityRole="checkbox" accessibilityState={{checked:tagBike}} onPress={()=>setTagBike(!tagBike)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start',borderWidth:1,borderColor:tagBike?colors.accent:'#2f3540',borderRadius:14,paddingHorizontal:10,paddingVertical:4,opacity:pressed?0.7:1})}><Icon name="moto" size={16} color={tagBike?colors.accent:'#adb5c1'}/><Text style={{color:tagBike?colors.accent:'#adb5c1',fontSize:12.5,fontWeight:'700'}}>{tagBike?`${bike.model_year} ${bike.manufacturer} ${bike.model}`:'Tag my bike'}</Text></Pressable>}
     </View>
    </View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{options(POST_CATEGORY_LABELS).map(o=>{const on=category===o.value;return <PickChip key={o.value} label={o.label} on={on} onPress={()=>setCategory(o.value)}/>;})}</View>
    <TextInput autoFocus multiline value={body} onChangeText={setBody} maxLength={4000} autoCapitalize="sentences" placeholder={hint} placeholderTextColor="#7d8593" selectionColor={colors.accent} accessibilityLabel="Post" style={{color:colors.text,fontSize:19,lineHeight:27,minHeight:140,textAlignVertical:'top',outlineStyle:'none'} as never}/>
    <AttachedPhotos photos={photos} uploading={uploading} size={104} onEdit={setEditing} onRemove={id=>{setPhotos(old=>old.filter(p=>p.id!==id));if(!seed?.photoIds?.includes(id))void api('/api/photos?id='+id,'DELETE').catch(()=>{});}}/>
    {(clip||!!clipStage)&&<View style={{width:220,height:124,borderRadius:12,overflow:'hidden',backgroundColor:'#000',alignItems:'center',justifyContent:'center'}}>
     {clip?<>{clip.poster_url&&<Image source={{uri:clip.poster_url}} style={{position:'absolute',width:220,height:124}} accessibilityIgnoresInvertColors/>}<Icon name="video" size={26}/><Text style={{position:'absolute',left:8,bottom:8,color:'#fff',fontSize:12,fontWeight:'700'}}>{clipLength(clip.duration_s)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Remove clip" hitSlop={8} onPress={()=>setClip(null)} style={{position:'absolute',top:6,right:6,width:24,height:24,borderRadius:12,backgroundColor:'rgba(0,0,0,0.7)',alignItems:'center',justifyContent:'center'}}><Icon name="close" size={12} weight={2.6}/></Pressable></>
      :<View style={{flexDirection:'row',gap:8,alignItems:'center'}}><ActivityIndicator color={colors.accent}/><Text style={{color:'#cfd5de',fontSize:13}}>{clipStage}</Text></View>}
    </View>}
    <PhotoEditSheet photo={editing} owner={profile.user_id} onClose={()=>setEditing(null)} onUse={p=>{const was=editing;setPhotos(old=>old.map(x=>x.id===was?.id?p:x));setEditing(null);}}/>
    <Notice text={notice}/>
   </ScrollView>
   <View style={{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,paddingTop:8,paddingBottom:kb?10:Math.max(insets.bottom,10),borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#262b34'}}>
    {tool('camera','Camera',()=>void add('camera'))}{tool('image','Photos',()=>void add('library'))}
    <Pressable accessibilityRole="button" accessibilityLabel="Add a clip, up to 60 seconds" disabled={!!clip||!!clipStage} onPress={()=>void (async()=>{setNotice('');try{const c=await pickAndUploadClip(setClipStage);if(c)setClip(c);}catch(e){setNotice(errorText(e));}finally{setClipStage('');}})()} hitSlop={8} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:7,paddingVertical:8,paddingHorizontal:4,opacity:clip||clipStage?0.35:pressed?0.6:1})}><Icon name="video" size={23} color={colors.text}/><Text style={{color:colors.text,fontSize:14,fontWeight:'600'}}>Clip</Text></Pressable>
    {/* The hint takes whatever width is left and wraps to two lines, so it is never cut off at the edge. */}
    <Text numberOfLines={2} style={{flex:1,minWidth:0,textAlign:'right',color:'#9aa2ae',fontSize:12.5,lineHeight:16}}>{photos.length?`${photos.length}/4 photos${clip?' + clip':''}`:clip?'1 clip':body.length>3500?`${4000-body.length} left`:'4 photos or a clip'}</Text>
   </View>
  </View>
 </PageSheet>;
}

function Comments({postId,onCount,onLikers,onRiderId,canWrite=true,onJoin}:{postId:string;onCount:(n:number)=>void;onLikers:(path:string)=>void;onRiderId:(id:string)=>void;canWrite?:boolean;onJoin?:(why:string)=>void}){
 const [comments,setComments]=useState<PostComment[]>([]),[text,setText]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 async function likeComment(c:PostComment){if(!canWrite){onJoin?.('To like comments,');return;}hSelect();setComments(old=>old.map(x=>x.id===c.id?{...x,liked:!c.liked,like_count:(c.like_count??0)+(c.liked?-1:1)}:x));try{await api('/api/comment-likes?comment_id='+c.id,c.liked?'DELETE':'PUT');}catch(e){setNotice(errorText(e));void load();}}
 const load=useCallback(async()=>{try{const data=await api<PostComment[]>('/api/comments?post_id='+postId);setComments(data);onCount(data.length);}catch(e){setNotice(errorText(e));}},[postId]);
 useEffect(()=>{void load();},[load]);
 // Every comment from someone else can be reported or its writer blocked, same as on the website (App Store rule 1.2).
 function commentMenu(c:PostComment){
  const send=(reason:string)=>void api('/api/reports','POST',{target_type:'comment',target_id:c.id,reason}).then(()=>setNotice('Report received. We review reports and remove comments that break the rules.')).catch(e=>setNotice(errorText(e)));
  const block=()=>Alert.alert(`Block ${riderName(c.author)}?`,'You won’t see their posts, comments, events or messages, and they won’t see yours.',[{text:'Cancel',style:'cancel'},{text:'Block',style:'destructive',onPress:()=>void api('/api/blocks?user_id='+c.user_id,'PUT').then(load).catch(e=>setNotice(errorText(e)))}]);
  Alert.alert(riderName(c.author),undefined,[
   {text:'Report comment',onPress:()=>Alert.alert('Why are you reporting it?',undefined,[{text:'Spam or scam',onPress:()=>send('Spam or scam')},{text:'Harassment or hate',onPress:()=>send('Harassment or hate')},{text:'Dangerous or unsafe',onPress:()=>send('Dangerous or unsafe advice')},{text:'Something else',onPress:()=>send('Something else')},{text:'Cancel',style:'cancel'}])},
   {text:'Block',style:'destructive',onPress:block},{text:'Cancel',style:'cancel'}]);
 }
 async function add(){if(busy||!text.trim())return;setBusy(true);try{await api('/api/comments','POST',{post_id:postId,body:text});setText('');await load();}catch(e){setNotice(errorText(e));}finally{setBusy(false);}}
 return <View style={{gap:12,paddingHorizontal:20,paddingTop:4}}>
  {comments.map(c=><View key={c.id} style={{flexDirection:'row',gap:10}}><Pressable accessibilityRole="button" accessibilityLabel={'View '+riderName(c.author)} hitSlop={4} onPress={()=>onRiderId(c.user_id)}><Avatar name={riderName(c.author)} uri={c.author.avatar_url} size={30}/></Pressable><View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:14.5,lineHeight:21}}><Text accessibilityRole="link" onPress={()=>onRiderId(c.user_id)} style={{fontWeight:'700'}}>{riderName(c.author)} </Text>{c.body}</Text><View style={{flexDirection:'row',gap:14}}><Text style={{color:'#9aa2ae',fontSize:12}}>{ago(c.created_at)}</Text><Pressable accessibilityRole="button" accessibilityLabel={c.liked?'Unlike comment':'Like comment'} accessibilityState={{selected:!!c.liked}} hitSlop={8} onPress={()=>void likeComment(c)}><Icon name={c.liked?'heartOn':'heart'} size={14} color={c.liked?'#e8607a':'#9aa2ae'}/></Pressable>{(c.like_count??0)>0&&<Pressable accessibilityRole="button" accessibilityLabel="See who liked this comment" hitSlop={8} onPress={()=>onLikers('/api/comment-likes?comment_id='+c.id)}><Text style={{color:'#9aa2ae',fontSize:12,fontWeight:'600'}}>{c.like_count===1?'1 like':c.like_count+' likes'}</Text></Pressable>}{c.mine&&<Pressable hitSlop={8} onPress={()=>void api('/api/comments?id='+c.id,'DELETE').then(load).catch(e=>setNotice(errorText(e)))}><Text style={{color:'#efb5be',fontSize:12,fontWeight:'600'}}>Delete</Text></Pressable>}{!c.mine&&<Pressable accessibilityRole="button" accessibilityLabel={`Report or block ${riderName(c.author)}`} hitSlop={8} onPress={()=>commentMenu(c)}><Text style={{color:'#9aa2ae',fontSize:12,fontWeight:'600'}}>Report</Text></Pressable>}</View></View></View>)}
  <Notice text={notice}/>
  <View style={{flexDirection:'row',alignItems:'center',gap:8,borderWidth:1,borderColor:'#2f3540',borderRadius:22,paddingLeft:14,paddingRight:5,paddingVertical:4}}><TextInput editable={!busy} onFocus={e=>{if(!canWrite){e.target?.blur?.();onJoin?.('To comment,');}}} value={text} onChangeText={setText} maxLength={2000} autoCapitalize="sentences" placeholder="Add a comment…" placeholderTextColor="#7d8593" accessibilityLabel="Add a comment" style={{flex:1,color:colors.text,fontSize:15,paddingVertical:8}} onSubmitEditing={()=>void add()} returnKeyType="send"/><Pressable accessibilityRole="button" accessibilityLabel="Post comment" disabled={busy||!text.trim()} onPress={()=>void add()} style={[{width:32,height:32,borderRadius:16,alignItems:'center',justifyContent:'center'},!!text.trim()&&blueLift]}>{!!text.trim()&&<BlueFace radius={16}/>}<Icon name="arrowUp" size={17} color={text.trim()?'#ffffff':'#7d8593'} weight={2.2}/></Pressable></View>
 </View>;
}

/* ------------------------------------------------------------------ Events */
const localStamp=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
/** Parse "YYYY-MM-DD HH:MM" as local time; reject anything that does not round-trip. */
export function parseLocalStamp(value:string):Date|null{
 const m=/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(value.trim());if(!m)return null;
 const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),Number(m[4]),Number(m[5]));
 return localStamp(d)===`${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`?d:null;
}
export function EventsScreen({onMessage}:{onMessage:(r:RiderRef)=>void}){
 const {profile,setProfile,profileError,reloadProfile}=useProfile();
 const [formNotice,setFormNotice]=useState('');const [events,setEvents]=useState<RideEvent[]>([]),[scope,setScope]=useState<'upcoming'|'past'>('upcoming'),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[creating,setCreating]=useState(false),[busy,setBusy]=useState(false),[open,setOpen]=useState(''),[viewing,setViewing]=useState(''),[going,setGoing]=useState<RideEvent|null>(null);
 const [title,setTitle]=useState(''),[type,setType]=useState('practice'),[starts,setStarts]=useState(()=>{const d=new Date(Date.now()+86400000);d.setHours(9,0,0,0);return localStamp(d);}),[ends,setEnds]=useState(''),[place,setPlace]=useState(''),[details,setDetails]=useState('');
 const [forWho,setForWho]=useState(false),[skill,setSkill]=useState<SkillLevel>('any'),[bikeSize,setBikeSize]=useState<BikeSize>('any'),[disc,setDisc]=useState<Discipline>('any');
 const [filter,setFilter]=useState<CrewFilter>(NO_FILTER),[filtering,setFiltering]=useState(false);
 const load=useCallback(async()=>{setLoading(true);try{setEvents(await api<RideEvent[]>(`/api/events?scope=${scope}&skill=${filter.skill}&bike=${filter.bike}&discipline=${filter.discipline}`));setNotice('');}catch(e){setNotice(errorText(e));}finally{setLoading(false);}},[scope,filter]);
 useFocusEffect(useCallback(()=>{if(profile!==undefined)void load();},[load,profile===undefined,profile?.user_id]));
 const [joinWhy,setJoinWhy]=useState('');
 const join=(why:string,fn:()=>void)=>{if(profile)fn();else setJoinWhy(why);};
 async function create(){
  if(busy)return;setBusy(true);
  try{
   const start=parseLocalStamp(starts),end=ends.trim()?parseLocalStamp(ends):null;
   if(!title.trim()||!place.trim())throw new Error('Enter the event name and the track or location.');
   if(!start||(ends.trim()&&!end))throw new Error('Pick a start date and time.');
   if(end&&end<start)throw new Error('The end time is before the start. Change the end, or clear it.');
   await api('/api/events','POST',{title,event_type:type,starts_at:start.toISOString(),ends_at:end?end.toISOString():null,location_name:place,description:details,skill_level:skill,bike_size:bikeSize,discipline:disc});
   success();setTitle('');setPlace('');setDetails('');setEnds('');setSkill('any');setBikeSize('any');setDisc('any');setForWho(false);setCreating(false);setScope('upcoming');await load();
  }catch(e){setFormNotice(errorText(e));}finally{setBusy(false);}
 }
 async function save(ev:RideEvent,status:'going'|'interested',pub?:boolean){try{const removing=ev.my_rsvp===status&&pub===undefined;if(removing)await api('/api/rsvps?event_id='+ev.id,'DELETE');else await api('/api/rsvps','PUT',{event_id:ev.id,status,...(pub===undefined?{}:{public:pub})});void syncNextEventWidget();
  // Going or interested turns on this event's reminders: the moment to ask for notifications (never at first launch).
  if(!removing&&!ev.my_rsvp)void enablePushAfterReminder();await load();}catch(e){setNotice(errorText(e));}}
 /** Saying "going" confirms first and asks whether to show the rider on the going list; the total counts them either way. */
 function rsvp(ev:RideEvent,status:'going'|'interested'){
  if(status==='going'&&ev.my_rsvp!=='going')Alert.alert('You’re going to '+ev.title,'Show your profile on the going list? You’re counted in the total either way.',[{text:'Show me',onPress:()=>void save(ev,'going',true)},{text:'Keep me private',onPress:()=>void save(ev,'going',false)},{text:'Cancel',style:'cancel'}]);
  else void save(ev,status);
 }
 if(viewing)return <RiderProfileView riderId={viewing} from="Events" onBack={()=>setViewing('')} onMessage={r=>{setViewing('');onMessage(r);}}/>;
 if(profileError&&!profile)return <Page title="Events"><Copy>Ride days, races, practice nights, clinics and meetups posted by riders.</Copy><ProfileUnavailable error={profileError} onRetry={()=>void reloadProfile()}/></Page>;
 if(profile===undefined)return <Page title="Events"><Copy>Loading…</Copy></Page>;
 // The primary action rides in the page footer, above the tab bar and the keyboard, so it is never half under either.
 const publish=creating?<View style={{padding:12,gap:6}}><Notice text={formNotice}/><Button disabled={busy} title={busy?'Saving…':'Publish event'} onPress={()=>void create()}/></View>:undefined;
 return <Page title="Events" footer={publish} footerForAction>
  <Segments value={scope} items={[{value:'upcoming',label:'Upcoming'},{value:'past',label:'Past'}]} onChange={setScope}/>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:filtering}} onPress={()=>setFiltering(f=>!f)} style={{flexDirection:'row',alignItems:'center',gap:8,alignSelf:'flex-start',paddingVertical:4}}>
   <Icon name="search" size={16} color={filterCount(filter)?colors.accent:'#adb5c1'}/>
   <Text style={{color:filterCount(filter)?colors.text:'#adb5c1',fontSize:14.5,fontWeight:'600'}}>{filterCount(filter)?`Filters · ${[filter.skill,filter.bike,filter.discipline].filter(v=>v!=='any').length} on`:'Find your crew: level, bike size, riding'}</Text>
   <Icon name={filtering?'chevronUp':'chevronDown'} size={14} color="#adb5c1"/>
  </Pressable>
  {filtering&&<Card>
   <Choices label="Level" value={filter.skill} items={SKILL_LEVELS.map(v=>({value:v,label:SKILL_LABELS[v]}))} onChange={v=>setFilter(f=>({...f,skill:v}))}/>
   <Choices label="Bike size" value={filter.bike} items={BIKE_SIZES.map(v=>({value:v,label:BIKE_LABELS[v]}))} onChange={v=>setFilter(f=>({...f,bike:v}))}/>
   <Choices label="Riding" value={filter.discipline} items={DISCIPLINES.map(v=>({value:v,label:DISCIPLINE_LABELS[v]}))} onChange={v=>setFilter(f=>({...f,discipline:v}))}/>
   {!!filterCount(filter)&&<Link title="Clear filters" onPress={()=>setFilter(NO_FILTER)}/>}
  </Card>}
  {!creating&&<StartRow icon="flag" title="Post an event" detail="Ride day, race, practice night, clinic or meetup" onPress={()=>join('To post an event,',()=>{setFormNotice('');setCreating(true);})}/>}
  {creating&&<Card><FormHead title="New event" onCancel={()=>{setFormNotice('');setCreating(false);}}/>
   <Field editable={!busy} label="Event name" placeholder="e.g. Saturday practice at Dade City" value={title} onChangeText={setTitle} maxLength={120} autoCapitalize="sentences"/>
   <Choices disabled={busy} label="Type" value={type} items={options(EVENT_TYPE_LABELS)} onChange={setType}/>
   <DateField disabled={busy} label="Starts" time value={starts} onChange={v=>{setStarts(v);const a=parseLocalStamp(v),b=ends.trim()?parseLocalStamp(ends):null;if(a&&b&&b<a)setEnds('');}} years={[new Date().getFullYear(),new Date().getFullYear()+2]} quick={rideDays()}/>
   <DateField disabled={busy} label="Ends" time optional seed={starts} value={ends} onChange={setEnds} years={[new Date().getFullYear(),new Date().getFullYear()+2]} quick={rideDays()}/>
   <Field editable={!busy} label="Track or location" placeholder="Track name or address" value={place} onChangeText={setPlace} maxLength={160} autoCapitalize="words"/>
   <Field editable={!busy} label="Details" placeholder="Gate time, classes, cost, what to bring" value={details} onChangeText={setDetails} multiline maxLength={4000} autoCapitalize="sentences"/>
   {!forWho?<Link title="Who it’s for (optional): level, bike size, riding" onPress={()=>setForWho(true)}/>:<>
    <Choices disabled={busy} label="Level" value={skill} items={SKILL_LEVELS.map(v=>({value:v,label:SKILL_LABELS[v]}))} onChange={setSkill}/>
    <Choices disabled={busy} label="Bike size" value={bikeSize} items={BIKE_SIZES.map(v=>({value:v,label:BIKE_LABELS[v]}))} onChange={setBikeSize}/>
    <Choices disabled={busy} label="Riding" value={disc} items={DISCIPLINES.map(v=>({value:v,label:DISCIPLINE_LABELS[v]}))} onChange={setDisc}/>
   </>}
  </Card>}
  <Notice text={notice}/>
  {loading&&!events.length&&<SkeletonList kind="event"/>}
  {!loading&&!events.length&&<Card><Copy strong>{filterCount(filter)?'No events match these filters.':scope==='upcoming'?'No upcoming events yet.':'No past events.'}</Copy><Copy>{scope==='upcoming'?'Post the next ride day or practice night so other riders can plan around it.':'Events you could see are listed here after they happen.'}</Copy></Card>}
  {events.map(ev=><Card key={ev.id}>
   <Row><Tag text={EVENT_TYPE_LABELS[ev.event_type]}/>{crewTags(ev).map(t=><Tag key={t} text={t}/>)}{ev.canceled_at?<Tag tone="bad" text="Canceled"/>:ev.my_rsvp?<Tag tone="good" text={ev.my_rsvp==='going'?'You’re going':'Interested'}/>:null}</Row>
   <Text style={{color:ev.canceled_at?colors.muted:colors.text,fontSize:19,fontWeight:'700',textDecorationLine:ev.canceled_at?'line-through':'none'}}>{ev.title}</Text>
   <View style={{gap:6}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name="clock" size={17} color="#adb5c1"/><Text style={{color:'#c9cfd9',fontSize:15}}>{when(ev.starts_at)}{ev.ends_at?' – '+when(ev.ends_at):''}</Text></View><View style={{flexDirection:'row',alignItems:'center',gap:8}}><Icon name="location" size={17} color="#adb5c1"/><Text style={{color:'#c9cfd9',fontSize:15,flex:1}}>{ev.location_name}</Text></View></View>
   {/* The going count lives on the tappable row below when there is one, so the host line does not repeat it. */}
   <Pressable accessibilityRole="button" accessibilityLabel={'View '+riderName(ev.host)} disabled={ev.mine} onPress={()=>setViewing(ev.user_id)} hitSlop={4}><Copy>{eventHostLine(riderName(ev.host),ev.going_count>0&&scope==='upcoming'?{...ev,going_count:0}:ev,scope==='past')}</Copy></Pressable>
   {!!ev.description&&<Text accessibilityHint="Shows the full details" numberOfLines={open===ev.id?undefined:3} onPress={()=>setOpen(open===ev.id?'':ev.id)} style={{color:colors.text,fontSize:15,lineHeight:23}}>{ev.description}</Text>}
   {ev.going_count>0&&scope==='upcoming'&&<Pressable accessibilityRole="button" accessibilityLabel="See who's going" onPress={()=>setGoing(ev)} style={{flexDirection:'row',alignItems:'center',gap:8}}>
    {!!(ev.going_riders??[]).length&&<View style={{flexDirection:'row'}}>{(ev.going_riders??[]).slice(0,5).map((r,i)=><View key={r.user_id} style={{marginLeft:i?-8:0,borderRadius:14,borderWidth:2,borderColor:colors.panel}}><Avatar name={riderName(r)} uri={r.avatar_url} size={24}/></View>)}</View>}
    <Text style={{color:'#adb5c1',fontSize:13.5,flex:1}}>{(ev.going_riders??[]).length?`${(ev.going_riders??[]).slice(0,2).map(r=>r.me?'You':riderName(r)).join(', ')}${ev.going_count>2?` and ${ev.going_count-Math.min(2,(ev.going_riders??[]).length)} more`:''} going`:`${ev.going_count} going`}</Text>
   </Pressable>}
   {!ev.canceled_at&&scope==='upcoming'&&ev.my_rsvp==='going'&&<Link title={ev.my_rsvp_public?'Riders can see you’re going · Hide me':'Only the host sees you’re going · Show me'} onPress={()=>void save(ev,'going',!ev.my_rsvp_public)}/>}
   {!ev.canceled_at&&scope==='upcoming'&&<View style={{flexDirection:'row',gap:10}}><RsvpButton on={ev.my_rsvp==='going'} title={ev.my_rsvp==='going'?'Going':'I’m going'} onPress={()=>join('To RSVP,',()=>void rsvp(ev,'going'))}/><RsvpButton on={ev.my_rsvp==='interested'} title="Interested" onPress={()=>join('To RSVP,',()=>void rsvp(ev,'interested'))}/></View>}
   <Row>
    {ev.mine&&<Link title={ev.canceled_at?'Restore event':'Cancel event'} onPress={()=>void api('/api/events?id='+ev.id,'PATCH',{canceled:!ev.canceled_at}).then(load).catch(e=>setNotice(errorText(e)))}/>}
    {ev.mine&&<Link danger title="Delete" onPress={()=>Alert.alert('Delete this event?','',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void api('/api/events?id='+ev.id,'DELETE').then(load).catch(e=>setNotice(errorText(e)))}])}/>}</Row>
   {!ev.mine&&<RiderActions rider={ev.host} target={{type:'event',id:ev.id}} onMessage={r=>join('To message riders,',()=>onMessage(r))} onBlocked={()=>void load()}/>}
  </Card>)}
  <RiderListSheet list={going?{title:`Going · ${going.going_count}`,riders:going.going_riders??[],footer:going.going_count>(going.going_riders??[]).length?`${going.going_count-(going.going_riders??[]).length===1?'1 more rider is':`${going.going_count-(going.going_riders??[]).length} more riders are`} going and kept it private.`:''}:null} onClose={()=>setGoing(null)} onRider={id=>{setGoing(null);setViewing(id);}}/>
 <JoinSheet visible={!!joinWhy} why={joinWhy} onClose={()=>setJoinWhy('')} onSaved={setProfile}/>
 </Page>;
}

/* ------------------------------------------------------------------ Messages */
export function MessagesScreen({startWith,onStarted}:{startWith?:RiderRef;onStarted:()=>void}){
 const pageBack=usePageBack();
 const {profile,setProfile,profileError,reloadProfile}=useProfile();
 const [threads,setThreads]=useState<ThreadSummary[]>([]),[active,setActive]=useState<RiderRef|null>(null),[viewing,setViewing]=useState(''),[messages,setMessages]=useState<ThreadMessage[]>([]),[text,setText]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const loadThreads=useCallback(async()=>{try{setThreads(await api<ThreadSummary[]>('/api/threads'));}catch(e){setNotice(errorText(e));}},[]);
 const open=useCallback(async(rider:RiderRef)=>{setActive(rider);setMessages([]);setNotice('');try{const data=await api<{messages:ThreadMessage[]}>('/api/thread?with='+rider.user_id);setMessages(data.messages);void loadThreads();}catch(e){setNotice(errorText(e));}},[loadThreads]);
 useFocusEffect(useCallback(()=>{if(profile)void loadThreads();},[loadThreads,profile?.user_id]));
 useEffect(()=>{if(startWith&&profile){void open(startWith);onStarted();}},[startWith?.user_id,profile?.user_id]);
 async function send(){if(busy||!active||!text.trim())return;setBusy(true);try{const sent=await api<ThreadMessage>('/api/thread','POST',{recipient_id:active.user_id,body:text});setMessages(old=>[...old,sent]);setText('');void loadThreads();}catch(e){setNotice(errorText(e));}finally{setBusy(false);}}
 if(profileError&&!profile)return <Page title="Messages"><Copy>Message a rider from a post or an event.</Copy><ProfileUnavailable error={profileError} onRetry={()=>void reloadProfile()}/></Page>;
 if(profile===undefined)return <Page title="Messages"><Copy>Loading…</Copy></Page>;
 if(!profile)return <Page title="Messages"><Copy>Message a rider from a post or an event.</Copy><NeedsProfile onSaved={setProfile}/></Page>;
 if(!active)return <Page title="Messages" back={pageBack}><Notice text={notice}/>
  {!threads.length&&<Card><Copy strong>No conversations yet.</Copy><Copy>Use “Message” on a post or event to start one. Messages are private between you and the other rider.</Copy></Card>}
  <View>{threads.map(t=><Pressable key={t.rider.user_id} accessibilityRole="button" accessibilityLabel={`${riderName(t.rider)}${t.unread?`, ${t.unread} new`:''}`} onPress={()=>void open(t.rider)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,paddingVertical:14,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#2a2f39',opacity:pressed?0.6:1})}><Avatar name={riderName(t.rider)} uri={t.rider.avatar_url} size={42}/><View style={{flex:1,gap:3}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{color:colors.text,fontSize:16,fontWeight:t.unread?'800':'600',flex:1}} numberOfLines={1}>{riderName(t.rider)}</Text><Text style={{color:'#7c858e',fontSize:12}}>{when(t.last_message.created_at)}</Text></View><Text numberOfLines={1} style={{color:t.unread?colors.text:'#adb5c1',fontSize:14}}>{t.last_message.mine?'You: ':''}{t.last_message.body}</Text></View>{t.unread>0&&<View style={{width:9,height:9,borderRadius:5,backgroundColor:colors.accent}}/>}</Pressable>)}</View>
 </Page>;
 if(viewing)return <RiderProfileView riderId={viewing} from="Messages" onBack={()=>setViewing('')} onMessage={()=>setViewing('')}/>;
 const canSend=!busy&&!!text.trim();
 const footer=<View><View style={{flexDirection:'row',alignItems:'flex-end',gap:8,paddingLeft:16,paddingRight:6,paddingVertical:6}}><TextInput accessibilityLabel={'Message '+riderName(active)} editable={!busy} value={text} onChangeText={setText} multiline maxLength={4000} autoCapitalize="sentences" placeholder={'Message '+riderName(active)} placeholderTextColor="#7d8593" style={{flex:1,color:colors.text,fontSize:16,lineHeight:21,maxHeight:120,paddingTop:9,paddingBottom:9}}/><Pressable accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{disabled:!canSend}} disabled={!canSend} onPress={()=>void send()} style={({pressed})=>[{width:38,height:38,borderRadius:19,backgroundColor:canSend?'transparent':'#23272f',alignItems:'center',justifyContent:'center'},canSend&&blueLift,pressed&&{transform:[{translateY:1}]}]}>{({pressed})=><>{canSend&&<BlueFace radius={19} pressed={pressed}/>}{busy?<ActivityIndicator size="small" color={colors.text}/>:<Icon name="arrowUp" size={20} color={canSend?'#ffffff':'#7d8593'} weight={2.2}/>}</>}</Pressable></View></View>;
 return <Page title={riderName(active)} back={{title:'All messages',onPress:()=>{setActive(null);void loadThreads();}}} footer={footer}>
  <Pressable accessibilityRole="button" onPress={()=>setViewing(active.user_id)} style={{flexDirection:'row',alignItems:'center',gap:10}}><Avatar name={riderName(active)} uri={active.avatar_url} size={32}/><Text style={{color:colors.text,fontSize:15,fontWeight:'700'}}>View profile</Text></Pressable>
  <Notice text={notice}/>
  {!messages.length&&<Copy>No messages yet. Say hello.</Copy>}
  {messages.map(m=><View key={m.id} style={{alignSelf:m.mine?'flex-end':'flex-start',maxWidth:'85%',backgroundColor:m.mine?'#1b2130':'#121418',borderRadius:18,paddingHorizontal:14,paddingVertical:10,gap:3}}><CopyText style={{color:colors.text,fontSize:16,lineHeight:22}}>{m.body}</CopyText><Text style={{color:'#7c858e',fontSize:11}}>{when(m.created_at)}</Text></View>)}
  <RiderActions rider={active} target={{type:'profile',id:active.user_id}} onBlocked={()=>{setActive(null);void loadThreads();}}/>
 </Page>;
}

/* ------------------------------------------------------------------ Setup log */
export function SetupLogCard({bike,onAsk,prefill}:{bike?:Bike;onAsk:(text:string)=>void;prefill?:{text:string;token:string}}){
 const [loaded,setLoaded]=useState(false);
 const [logs,setLogs]=useState<SetupLog[]>([]),[adding,setAdding]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');const [showMore,setShowMore]=useState(false);const [justLogged,setJustLogged]=useState<{id:string|null;track:string;day:string;change:string}|null>(null);
 const [date,setDate]=useState(()=>new Date().toISOString().slice(0,10)),[track,setTrack]=useState(''),[conditions,setConditions]=useState(''),[hours,setHours]=useState(''),[settings,setSettings]=useState<Record<string,string>>({}),[change,setChange]=useState(''),[result,setResult]=useState<SetupResult>('not_tested'),[notes,setNotes]=useState('');
 const load=useCallback(async()=>{if(!bike)return;try{setLogs(setupLogsWithPending(await api<SetupLog[]>('/api/setup-logs?bike_id='+bike.id),bike.id));setNotice('');}catch(e){setNotice(errorText(e));}finally{setLoaded(true);}},[bike?.id]);
 useFocusEffect(useCallback(()=>{setLogs([]);setLoaded(false);void load();},[load]));
 function begin(){const latest=logs[0];setSettings(Object.fromEntries(SETUP_FIELDS.map(f=>[f.key,latest?.settings[f.key]==null?'':String(latest.settings[f.key])])));setHours(bike?.engine_hours?.toString()??'');setChange('');setNotes('');setResult('not_tested');setAdding(true);}
 async function save(){
  if(busy||!bike)return;setBusy(true);
  try{
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00')))throw new Error('Pick the date you rode.');
   const h=hours.trim()?Number(hours):null;if(h!==null&&(!Number.isFinite(h)||h<0))throw new Error('Hours must be zero or greater.');
   const logBody={bike_id:bike.id,recorded_at:new Date(date+'T12:00:00').toISOString(),track,conditions,engine_hours:h,settings:Object.fromEntries(SETUP_FIELDS.map(f=>[f.key,settings[f.key]?.trim()||null])),change_made:change,result,notes};const savedLog=await apiQueued<SetupLog>('/api/setup-logs',logBody,{...logBody,user_id:'',created_at:new Date().toISOString()} as Omit<SetupLog,'id'>,'Setup log');if(savedLog.pending)setNotice('No signal. Saved on this phone; it sends when you’re back in range.');
   success();setAdding(false);setJustLogged({id:savedLog.pending?null:savedLog.id,track,day:date,change});await load();
  }catch(e){setNotice(errorText(e));}finally{setBusy(false);}
 }
 // From Siri ("Log a setup change in BAK MX"): open a new entry, last settings carried over, with the change filled in.
 useEffect(()=>{if(!prefill||!loaded||!bike||usedLinkTokens.has(prefill.token))return;usedLinkTokens.add(prefill.token);begin();setChange(prefill.text);},[prefill?.token,loaded,bike?.id]);
 const describe=(log:SetupLog)=>SETUP_FIELDS.filter(f=>log.settings[f.key]!=null&&log.settings[f.key]!=='').map(f=>`${f.label}: ${log.settings[f.key]}`).join('; ');
 if(!bike)return null;
 return <View style={{gap:16}}>
  <Card><Notice text={notice}/>
   {adding?<FormHead title="Log a setup" onCancel={()=>setAdding(false)}/>:<StartRow icon="shock" title="Log a setup" detail="One change, how it rode" onPress={begin}/>}
   {adding&&<View style={{gap:12}}>
    <Field editable={!busy} label="What did you change?" placeholder="Fork comp 2 softer" value={change} onChangeText={setChange} maxLength={1000} autoCapitalize="sentences"/>
    <Choices disabled={busy} label="How was it?" value={result} items={options(SETUP_RESULT_LABELS)} onChange={v=>setResult(v as SetupResult)}/>
    <Field editable={!busy} label="Track" placeholder="Dade City" value={track} onChangeText={setTrack} maxLength={120} autoCapitalize="words"/>
    <Field editable={!busy} label="Notes" placeholder="Better in the ruts, still kicks in the whoops" value={notes} onChangeText={setNotes} multiline maxLength={4000} autoCapitalize="sentences"/>
    <Pressable accessibilityRole="button" onPress={()=>setShowMore(!showMore)}><Text style={{color:colors.text,fontWeight:'700'}}>{showMore?'Hide conditions and settings':'Conditions, date, hours and full settings'}</Text></Pressable>
    {showMore&&<>
    <Field editable={!busy} label="Conditions" placeholder="Sand, hard-pack, wet…" value={conditions} onChangeText={setConditions} maxLength={200} autoCapitalize="sentences"/>
    <DateField disabled={busy} label="Date" value={date} onChange={setDate} years={[new Date().getFullYear()-5,new Date().getFullYear()]} quick={recentDays()}/>
    <Field editable={!busy} label="Hours" value={hours} onChangeText={setHours} keyboardType="decimal-pad"/>
    {(['Fork','Shock','Chassis','Engine'] as const).map(group=><View key={group} style={{gap:10}}><Text style={{color:'#9aa2ae',fontSize:12,fontWeight:'800',letterSpacing:2}}>{group.toUpperCase()}</Text>{SETUP_FIELDS.filter(f=>f.group===group).map(f=><Field editable={!busy} key={f.key} label={f.label} value={settings[f.key]??''} onChangeText={v=>setSettings(old=>({...old,[f.key]:v}))} maxLength={200}/>)}</View>)}
    </>}
    <Button disabled={busy} title={busy?'Saving…':'Save'} onPress={()=>void save()}/>
   </View>}
   {!logs.length&&!adding&&<Copy>Log one change and how it rode. Next time at this track you’ll know what worked.</Copy>}
   {logs.length>0&&!adding&&!!bike&&<Link title="Export this log" onPress={()=>{const made=new Date().toISOString(),label=bikeLabel(bike);void shareCsv(logFileName('setup',label,made),setupLogCsv(label,logs,made),'Setup log').catch(e=>setNotice(errorText(e)));}}/>}
  </Card>
  {justLogged&&!adding&&<TrackReportCard track={justLogged.track} day={justLogged.day} setupLogId={justLogged.id} setupLabel={justLogged.change} recent={logs.map(l=>l.track)} showOthers onClose={()=>setJustLogged(null)}/>}
  {logs.map((log,i)=>{const prior=logs[i+1],diff=prior?setupDifferences(prior.settings,log.settings):[];return <Card key={log.id}>
   <Row><Tag tone={log.result==='better'?'good':log.result==='worse'?'bad':'info'} text={SETUP_RESULT_LABELS[log.result]}/><Text style={{color:colors.muted,fontSize:12}}>{day(log.recorded_at)}{log.engine_hours!==null?` · ${log.engine_hours} h`:''}</Text></Row>
   <Text style={{color:colors.text,fontSize:18,fontWeight:'700'}}>{log.track||'Track not recorded'}</Text>
   {!!log.conditions&&<Copy>{log.conditions}</Copy>}
   {!!log.change_made&&<Text style={{color:colors.text,fontSize:15,lineHeight:22}}>Changed: {log.change_made}</Text>}
   {diff.map(d=><Text key={d.key} style={{color:colors.primary,fontSize:14,lineHeight:21}}>• {d.label}: {d.from} → {d.to}</Text>)}
   {!!log.notes&&<CopyText style={{color:colors.text,fontSize:15,lineHeight:22}}>{log.notes}</CopyText>}
   <Copy>{describe(log)||'No settings recorded.'}</Copy>
   <Row><Link title="Ask BAK about this" onPress={()=>onAsk(`Setup log from ${day(log.recorded_at)}${log.track?' at '+log.track:''}${log.conditions?' ('+log.conditions+')':''}. Settings: ${describe(log)||'none recorded'}.${log.change_made?' Change made: '+log.change_made+'.':''} Result: ${SETUP_RESULT_LABELS[log.result]}.${log.notes?' Notes: '+log.notes:''}\n\nWhat should I try next?`)}/>
    {/* Delete lives behind More, away from the primary action, so a glove never lands on it by mistake. */}
    <View style={{flex:1,alignItems:'flex-end'}}><Pressable accessibilityRole="button" accessibilityLabel="More options for this entry" hitSlop={12} onPress={()=>Alert.alert('This setup entry',day(log.recorded_at)+(log.track?' · '+log.track:''),[{text:'Delete entry',style:'destructive',onPress:()=>void api('/api/setup-logs?id='+log.id,'DELETE').then(load).catch(e=>setNotice(errorText(e)))},{text:'Cancel',style:'cancel'}])} style={({pressed})=>({padding:4,opacity:pressed?0.6:1})}><Icon name="more" size={22} color="#adb5c1"/></Pressable></View></Row>
  </Card>;})}
 </View>;
}

/* ------------------------------------------------------------------ Parts catalog */
/** Catalog section names arrive in capitals ("FRONT FORK, TRIPLE CLAMP"); show them in normal case, keeping known abbreviations. */
const sectionName=niceName;
const hasDiagram=(u:string)=>/^https:\/\//.test(u)&&!/NoImage/i.test(u);
/** The numbers printed on the diagram, as a strip to tap: the picture has no tap positions on file, so this is how a rider
 *  goes from a number on the drawing to its part. Tapping the picked number again shows the whole list. */
function RefStrip({refs,picked,onPick,light}:{refs:string[];picked:string;onPick:(ref:string)=>void;light?:boolean}){
 if(refs.length<2)return null;
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:7,paddingRight:8}}>
  {refs.map(r=>{const on=r===picked;return <Pressable key={r} haptic="select" accessibilityRole="button" accessibilityState={{selected:on}} accessibilityLabel={`Part ${r} on the diagram`} hitSlop={4} onPress={()=>onPick(on?'':r)}
   style={{minWidth:40,height:36,paddingHorizontal:10,borderRadius:10,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:on?colors.accent:light?'#c9ced6':'#2a2f39',backgroundColor:on?colors.accent:light?'#f1f3f6':'#0e1015'}}>
   <Text style={{color:on?'#fff':light?'#1f2937':colors.text,fontSize:13.5,fontWeight:'800'}}>{r}</Text></Pressable>;})}
 </ScrollView>;
}
/** The exploded diagram for a parts section. Tap to open it full screen and pinch to zoom; the number strip rides along at the
 *  bottom of the full-screen view, with the picked part's name and price, so a rider never loses the drawing to find a part. */
function Diagram({uri,title,refs,picked,onPick,pickedLine}:{uri:string;title:string;refs:string[];picked:string;onPick:(ref:string)=>void;pickedLine:string}){
 const [open,setOpen]=useState(false),[failed,setFailed]=useState(false),[ratio,setRatio]=useState(1.3);const insets=useSafeAreaInsets();
 useEffect(()=>{Image.getSize(uri,(w,h)=>{if(w&&h)setRatio(w/h);},()=>{});},[uri]);
 if(failed)return <Link title="Open exploded diagram" onPress={()=>void Linking.openURL(uri).catch(()=>{})}/>;
 return <>
  <Pressable accessibilityRole="imagebutton" accessibilityLabel={`Exploded diagram: ${title}. Tap to enlarge`} onPress={()=>setOpen(true)} style={{backgroundColor:'#fff',borderRadius:10,overflow:'hidden'}}>
   <Image source={{uri}} onError={()=>setFailed(true)} resizeMode="contain" style={{width:'100%',aspectRatio:ratio,maxHeight:420}}/>
   <Text style={{position:'absolute',right:8,bottom:6,fontSize:11.5,color:'#4b5563',fontWeight:'600'}}>Tap to zoom</Text>
  </Pressable>
  <Modal visible={open} animationType="fade" onRequestClose={()=>setOpen(false)} supportedOrientations={['portrait','landscape']}>
   <View style={{flex:1,backgroundColor:'#fff'}}>
    <ScrollView maximumZoomScale={5} minimumZoomScale={1} centerContent bouncesZoom contentContainerStyle={{flexGrow:1,justifyContent:'center'}}>
     <Image source={{uri}} resizeMode="contain" style={{width:'100%',aspectRatio:ratio}}/>
    </ScrollView>
    {refs.length>1&&<View style={{paddingHorizontal:14,paddingTop:10,paddingBottom:Math.max(insets.bottom,10)+4,gap:8,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#d5d9e0',backgroundColor:'#fff'}}>
     <Text numberOfLines={1} style={{color:'#374151',fontSize:13.5,fontWeight:picked?'700':'500'}}>{picked?pickedLine:'Tap the number you see on the diagram'}</Text>
     <RefStrip light refs={refs} picked={picked} onPick={onPick}/>
     {!!picked&&<Pressable accessibilityRole="button" onPress={()=>setOpen(false)} style={{alignSelf:'flex-start',paddingVertical:4}}><Text style={{color:'#1d4ed8',fontSize:14,fontWeight:'800'}}>Show this part</Text></Pressable>}
    </View>}
    <Pressable accessibilityRole="button" accessibilityLabel="Close diagram" onPress={()=>setOpen(false)} style={{position:'absolute',top:insets.top+10,right:14,backgroundColor:'#111',borderRadius:18,paddingHorizontal:14,paddingVertical:8}}><Text style={{color:'#fff',fontWeight:'700'}}>Done</Text></Pressable>
   </View>
  </Modal>
 </>;
}
const usd=(n:number)=>'$'+n.toFixed(2);
/** One section of the factory parts book: the diagram, its numbers to tap, and one line per part (number on the drawing, name,
 *  then the store price when the partner store lists that exact part number, otherwise the part number). A row opens for the
 *  full name, quantity, the part number to copy and the buy button. */
function SectionParts({title,diagramUrl,parts,make}:{title:string;diagramUrl:string;parts:DiagramRow[];make:string}){
 const [picked,setPicked]=useState(''),[openRow,setOpenRow]=useState<number|null>(null);
 const refs=diagramRefs(parts),shown=rowsForRef(parts,picked),first=shown[0];
 const pick=(ref:string)=>{setPicked(ref);const hit=rowsForRef(parts,ref);setOpenRow(ref&&hit.length===1?hit[0].id:null);};
 const pickedLine=first?`${picked}: ${rowName(first.description)}${shown.length>1?` and ${shown.length-1} more`:''}${first.store?.price?` · ${usd(first.store.price)}`:''}`:'';
 const anyPrice=parts.some(p=>p.store?.price);
 return <View style={{gap:10,paddingBottom:14}}>
  {hasDiagram(diagramUrl)&&<Diagram uri={diagramUrl} title={title} refs={refs} picked={picked} onPick={pick} pickedLine={pickedLine}/>}
  {refs.length>1&&<View style={{gap:7}}><Text style={{color:'#8f97a4',fontSize:12.5}}>{picked?`Showing part ${picked}. Tap it again for the whole list.`:'Tap the number you see on the diagram.'}</Text><RefStrip refs={refs} picked={picked} onPick={pick}/></View>}
  <View>{shown.map((p,i)=>{const open=openRow===p.id,ref=diagramRef(p.callout),price=p.store?.price;
   return <View key={p.id} style={{borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.08)'}}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} accessibilityLabel={`${ref?`Part ${ref}. `:''}${rowName(p.description)}${price?`, ${usd(price)}`:''}`} onPress={()=>setOpenRow(open?null:p.id)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:10,minHeight:46,opacity:pressed?0.7:1})}>
     <Text numberOfLines={1} style={{width:ref.length>3?58:30,color:open?colors.accent:colors.text,fontSize:ref.length>3?12.5:14.5,fontWeight:'800'}}>{ref}</Text>
     <Text numberOfLines={1} style={{flex:1,color:colors.text,fontSize:15}}>{rowName(p.description)}</Text>
     {price?<Text numberOfLines={1} style={{color:'#fff',fontSize:14.5,fontWeight:'800'}}>{usd(price)}</Text>:<Text numberOfLines={1} style={{maxWidth:118,color:'#8f97a4',fontSize:12.5}}>{p.part_number||''}</Text>}
     <Icon name={open?'chevronDown':'chevronRight'} size={13} color="#6f7784"/>
    </Pressable>
    {open&&<View style={{gap:10,paddingBottom:12,paddingLeft:ref.length>3?68:40}}>
     <CopyText style={{color:'#c9cfd9',fontSize:14,lineHeight:20}}>{[rowName(p.description),rowDetail(p)].filter(Boolean).join(' · ')}</CopyText>
     {p.store?<Buy stores={[p.store]} part={{kind:'factory',brand:make,part_number:p.part_number??''}}/>:<Text style={{color:'#8f97a4',fontSize:13,lineHeight:18}}>{p.part_number?'Not listed at our partner store by this part number. Copy the number for your dealer.':'No part number on file for this one.'}</Text>}
     {!!p.part_number&&<Pressable accessibilityRole="button" accessibilityLabel={`Part number ${p.part_number}. Tap to copy`} hitSlop={8} onPress={()=>copyText(p.part_number!,'Part number copied')} style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{color:'#8f97a4',fontSize:12.5}}>Part no. {p.part_number}</Text><Text style={{color:'#a9c6f7',fontSize:12.5,fontWeight:'800'}}>Copy</Text></Pressable>}
    </View>}
   </View>;})}</View>
  <Text style={{color:'#7d8593',fontSize:12,lineHeight:17}}>Quantities are per assembly, not whole-bike totals.{anyPrice?' Prices are what the store showed when BAK last checked; its page has today’s price and stock. '+PARTNER_NOTE:''}</Text>
 </View>;
}
export function PartsCatalogCard({bike}:{bike?:Bike}){
 const [catalog,setCatalog]=useState<PartCatalog|null|undefined>(undefined),[assemblies,setAssemblies]=useState<PartAssembly[]>([]),[open,setOpen]=useState(''),[parts,setParts]=useState<DiagramRow[]|null>(null),[find,setFind]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{let live=true;setCatalog(undefined);setAssemblies([]);setOpen('');setParts(null);setNotice('');if(bike)api<{catalog:PartCatalog|null;assemblies:PartAssembly[]}>('/api/parts/catalog?bike_id='+bike.id).then(d=>{if(live){setCatalog(d.catalog);setAssemblies(d.assemblies);}}).catch(e=>{if(live){setNotice(errorText(e));setCatalog(null);}});return()=>{live=false;};},[bike?.id]);
 // parts: null while the section's list loads, the list (maybe empty) once it has. A failed request shows the error and an
 // empty list with a retry line, so "Loading parts" never stays on screen for ever.
 async function show(a:PartAssembly){const failed=open===a.id&&!!notice&&parts!==null&&!parts.length;if(open===a.id&&!failed){setOpen('');return;}setOpen(a.id);setParts(null);setNotice('');try{setParts(await api<DiagramRow[]>('/api/parts?assembly_id='+a.id));}catch(e){setNotice(errorText(e));setParts([]);}}
 if(!bike||catalog===undefined)return null;
 const shown=assemblies.filter(a=>a.name.toLowerCase().includes(find.trim().toLowerCase()));
 return <Card><Copy strong>Parts catalog</Copy><Notice text={notice}/>
  {!catalog?<Copy>No parts catalog for this bike yet. Parts are only shown when they’re listed for your exact year and version, never borrowed from a neighboring year.</Copy>:<>
   <Copy>{catalog.assembly_count} sections · {catalog.part_count} parts{catalog.complete?'':' · not every section is listed yet'}</Copy>
   <Field label="Find an assembly" value={find} onChangeText={setFind}/>
   {PART_AREAS.flatMap(area=>{const list=shown.filter(a=>partArea(a.name)===area);return list.length?[<Text key={'h-'+area} accessibilityRole="header" style={{color:'#8b93a0',fontSize:12.5,...LABEL,letterSpacing:0.6,marginTop:12,paddingLeft:4}}>{area.charAt(0).toUpperCase()+area.slice(1)}</Text>,<Raised key={'p-'+area} radius={18}><View style={{paddingHorizontal:16}}>{list.map((a,i)=><View key={a.id} style={{borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.09)'}}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:open===a.id}} onPress={()=>void show(a)} style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:54,gap:12}}><Text style={{color:colors.text,fontSize:16.5,fontWeight:'600',flex:1}}>{sectionName(a.name)}</Text><Icon name={open===a.id?'chevronDown':'chevronRight'} size={16} color="#8f97a4"/></Pressable>
    {open===a.id&&(parts===null?<View style={{paddingBottom:14}}><Copy>Loading parts…</Copy></View>:!parts.length?<View style={{paddingBottom:14}}><Copy>{notice?'The parts list didn’t load. Tap the section to try again.':'No parts listed for this section.'}</Copy></View>:<SectionParts title={sectionName(a.name)} diagramUrl={a.diagram_url} parts={parts} make={bike.manufacturer}/>)}
   </View>)}</View></Raised>]:[];})}
  </>}
 </Card>;
}

/* ------------------------------------------------------------------ Setup guide */
export function SetupGuideCard({onAsk,bike}:{onAsk?:(text:string)=>void;bike?:Bike}){
 // Only what this bike has: no carburetor jetting on a fuel-injected four-stroke.
 const engine=bike?garageModelInfo[`${bike.manufacturer}|${bike.model}`]?.engine:undefined;
 const shownAdjusters=adjusters.filter(a=>!(engine==='4-stroke'&&a.id==='two_stroke_jetting'));
 const [view,setView]=useState<'feel'|'adjusters'>('feel'),[open,setOpen]=useState('');
 const head=(id:string,label:string,sub?:string)=><Pressable accessibilityRole="button" accessibilityState={{expanded:open===id}} onPress={()=>setOpen(open===id?'':id)} style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',minHeight:54,paddingVertical:10,gap:12}}><View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:16.5,fontWeight:'600'}}>{label}</Text>{!!sub&&<Text numberOfLines={1} style={{color:'#9aa2ae',fontSize:13}}>{sub}</Text>}</View><Icon name={open===id?'chevronDown':'chevronRight'} size={16} color="#8f97a4"/></Pressable>;
 const line=(i:number)=>({borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.09)'});
 return <Card>
  <Segments value={view} items={[{value:'feel',label:'By what you feel'},{value:'adjusters',label:'By adjustment'}]} onChange={v=>{setView(v);setOpen('');}}/>
  <Raised radius={18}><View style={{paddingHorizontal:16}}>
  {view==='feel'?symptomGuides.map((g,i)=><View key={g.id} style={line(i)}>{head(g.id,`“${g.rider_says[0]}”`,g.rider_says.slice(1,4).join(', '))}
   {open===g.id&&<View style={{gap:8,paddingBottom:14}}><Copy>{g.where}</Copy><Text style={{color:'#9aa2ae',fontSize:13.5,fontWeight:'700',letterSpacing:0}}>Check first</Text>{g.check_first.map((c,i)=><Text key={i} style={{color:colors.text,fontSize:15,lineHeight:22}}>• {c}</Text>)}<Text style={{color:'#9aa2ae',fontSize:13.5,fontWeight:'700',letterSpacing:0}}>Likely causes</Text>{g.likely.map((l,i)=><View key={i} style={{gap:2}}><Text style={{color:colors.text,fontSize:15,fontWeight:'700',lineHeight:22}}>{l.cause}</Text><Copy>{l.tell}</Copy><Text style={{color:colors.primary,fontSize:15,lineHeight:22}}>First change: {l.first_change}</Text></View>)}{onAsk&&<Link title="Ask BAK about this on my bike" onPress={()=>onAsk(`My bike ${g.rider_says[0]}. `)}/>}</View>}</View>)
  :shownAdjusters.map((a,i)=><View key={a.id} style={line(i)}>{head(a.id,a.name)}
   {open===a.id&&<View style={{gap:8,paddingBottom:14}}><Text style={{color:colors.text,fontSize:15,lineHeight:22}}>{a.controls}</Text><Text style={{color:'#9aa2ae',fontSize:13.5,fontWeight:'700',letterSpacing:0}}>Firmer / more</Text><Text style={{color:colors.text,fontSize:15,lineHeight:22}}>{a.firmer_or_more}</Text><Copy>Too much: {a.too_much}</Copy><Text style={{color:'#9aa2ae',fontSize:13.5,fontWeight:'700',letterSpacing:0}}>Softer / less</Text><Text style={{color:colors.text,fontSize:15,lineHeight:22}}>{a.softer_or_less}</Text><Copy>Too little: {a.too_little}</Copy><Copy>{a.notes}</Copy></View>}</View>)}
  </View></Raised>
  <View style={{marginTop:6}}><Eyebrow>BEFORE YOU TOUCH A CLICKER</Eyebrow></View>{beforeYouTune.map((b,i)=><Copy key={i}>• {b}</Copy>)}
 </Card>;
}

/* ------------------------------------------------------------------ Rider profile */
export function RiderProfileView({riderId,from='Community',onBack,onMessage}:{riderId:string;from?:string;onBack:()=>void;onMessage:(r:RiderRef)=>void}){
 const [data,setData]=useState<{profile:Profile;posts:{id:string;category:PostCategory;body:string;bike_label:string;created_at:string;photos?:Photo[];video?:Post['video']}[];bikes?:PublicBike[];mine:boolean;followers?:number;following_count?:number;following?:boolean}|null>(null),[notice,setNotice]=useState('');
 useEffect(()=>{let live=true;setData(null);setNotice('');api<NonNullable<typeof data>>('/api/profiles?id='+riderId).then(d=>{if(live)setData(d);}).catch(e=>{if(live)setNotice(errorText(e));});return()=>{live=false;};},[riderId]);
 return <Page title=""><BackLink title={from} onPress={onBack}/><Notice text={notice}/>
  {!data&&!notice&&<Copy>Loading rider…</Copy>}
  {data&&<>
   <View style={{alignItems:'center',gap:8,paddingVertical:8}}>
    <Avatar name={riderName(data.profile)} uri={data.profile.avatar_url} size={92}/>
    <View style={{flexDirection:'row',alignItems:'center',gap:10}}>{!!data.profile.race_number&&<RacePlate number={data.profile.race_number}/>}<Text style={{color:colors.text,fontSize:21,...DISPLAY,letterSpacing:0}}>{riderName(data.profile)}</Text></View>
    <Text style={{color:'#adb5c1',fontSize:14}}>@{data.profile.handle}{data.profile.location?' · '+data.profile.location:''}{data.profile.riding_class?' · '+data.profile.riding_class:''}</Text>
    {!!data.profile.bio&&<CopyText style={{color:colors.text,fontSize:15.5,lineHeight:23,textAlign:'center'}}>{data.profile.bio}</CopyText>}
    <Text style={{color:'#9aa2ae',fontSize:12.5}}>Riding with BAK MX since {new Date(data.profile.created_at).toLocaleDateString([],{month:'long',year:'numeric'})}</Text>
    <Text style={{color:'#adb5c1',fontSize:13.5}}><Text style={{color:colors.text,fontWeight:'800'}}>{data.followers??0}</Text> {data.followers===1?'follower':'followers'} · <Text style={{color:colors.text,fontWeight:'800'}}>{data.following_count??0}</Text> following</Text>
    {!data.mine&&<FollowButton riderId={data.profile.user_id} following={!!data.following} onChange={on=>setData(d=>d?{...d,following:on,followers:Math.max(0,(d.followers??0)+(on?1:-1))}:d)} onError={setNotice}/>}
    {!data.mine&&<RiderActions rider={data.profile} target={{type:'profile',id:data.profile.user_id}} onMessage={onMessage} onBlocked={onBack}/>}
   </View>
   <PublicGarage bikes={data.bikes??[]} raceNumber={data.profile.race_number}/>
   <Eyebrow>RECENT POSTS</Eyebrow>{!data.posts.length&&<Copy>No posts yet.</Copy>}
   <View style={{marginHorizontal:-20}}>{data.posts.map(p=><View key={p.id} style={{paddingVertical:16,gap:10,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#262b34'}}><Text style={{color:'#adb5c1',fontSize:12.5,paddingHorizontal:20}}><Text style={{color:colors.text,fontWeight:'700'}}>{POST_CATEGORY_LABELS[p.category]}</Text>{p.bike_label?' · '+p.bike_label:''} · {ago(p.created_at)}</Text><CopyText style={{color:colors.text,fontSize:16,lineHeight:24,paddingHorizontal:20}}>{p.body}</CopyText>{p.video&&<PostClip video={p.video}/>}{!!p.photos?.length&&<PostPhotos photos={p.photos}/>}</View>)}</View>
  </>}
 </Page>;
}

/** Near me is on: pick how far, and manage the riding area it measures from. */
function NearBar({miles,onMiles,onUpdate,onRemove}:{miles:number;onMiles:(n:number)=>void;onUpdate:()=>void;onRemove:()=>void}){
 return <View style={{gap:8}}>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'}}><Text style={{color:'#adb5c1',fontSize:12.5,fontWeight:'600'}}>Within</Text>{NEAR_RADII.map(n=><PickChip key={n} small radio label={`${n} mi`} on={miles===n} onPress={()=>onMiles(n)}/>)}</View>
  <View style={{flexDirection:'row',gap:20,alignItems:'center'}}><Text style={{flex:1,color:'#adb5c1',fontSize:12.5,lineHeight:17}}>Measured from your riding area, a rounded spot a few miles across.</Text><LinkActionLite title="Update" onPress={onUpdate}/><LinkActionLite muted title="Remove" onPress={()=>Alert.alert('Remove your riding area?','Near me turns off, and riders near you will no longer find you by distance.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:onRemove}])}/></View>
 </View>;
}
/** Follow or unfollow one rider. Changes at once and puts itself back if the save fails. */
function FollowButton({riderId,following,onChange,onError,small=false}:{riderId:string;following:boolean;onChange:(on:boolean)=>void;onError:(text:string)=>void;small?:boolean}){
 const [busy,setBusy]=useState(false);
 async function toggle(){if(busy)return;setBusy(true);const next=!following;hSelect();onChange(next);try{await api('/api/follows?user_id='+riderId,next?'PUT':'DELETE');}catch(e){onChange(!next);onError(errorText(e));}finally{setBusy(false);}}
 return <Pressable accessibilityRole="button" accessibilityState={{selected:following}} accessibilityLabel={following?'Following. Tap to unfollow':'Follow'} hitSlop={6} onPress={()=>void toggle()} style={({pressed})=>({opacity:pressed?0.75:1,minWidth:small?96:140,alignItems:'center',borderRadius:11,paddingHorizontal:small?14:22,paddingVertical:small?8:11,borderWidth:1,borderColor:following?'#3a4150':colors.accent,backgroundColor:following?'transparent':colors.accent})}>
  <Text style={{color:following?colors.text:'#fff',fontSize:small?13.5:15,fontWeight:'800'}}>{following?'Following':'Follow'}</Text></Pressable>;
}
/** Find riders: search by name, handle, town, class or bike, narrow by make, follow from the list. */
function FindRidersSheet({visible,onClose,onRider}:{visible:boolean;onClose:()=>void;onRider:(id:string)=>void}){
 const insets=useSafeAreaInsets();
 const [text,setText]=useState(''),[make,setMake]=useState(''),[mine,setMine]=useState(false),[riders,setRiders]=useState<FoundRider[]|null>(null),[notice,setNotice]=useState('');
 const [near,setNear]=useState(0);const area=useRidingArea(visible);
 const toggleNear=async()=>{if(near){setNear(0);return;}if(await area.ensure())setNear(NEAR_DEFAULT);};
 const run=useRef(0);
 useEffect(()=>{if(!visible)return;const me=++run.current;
  const t=setTimeout(()=>{api<FoundRider[]>(`/api/riders?q=${encodeURIComponent(text.trim())}&make=${encodeURIComponent(make)}${mine?'&following=1':''}${near?'&near='+near:''}`).then(r=>{if(me===run.current){setRiders(r);setNotice('');}}).catch(e=>{if(me===run.current)setNotice(errorText(e));});},text?320:0);
  return()=>clearTimeout(t);},[visible,text,make,mine,near]);
 const set=(id:string,on:boolean)=>setRiders(old=>old?old.map(r=>r.user_id===id?{...r,following:on,followers:Math.max(0,r.followers+(on?1:-1))}:r):old);
 return <PageSheet visible={visible} animationType="slide" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:colors.bg}}>
   <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingTop:Platform.OS==='ios'?14:insets.top+10,paddingBottom:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#262b34'}}>
    <View style={{flex:1}}/><Text style={{color:colors.text,fontSize:17,fontWeight:'800'}}>Find riders</Text>
    <View style={{flex:1,alignItems:'flex-end'}}><Pressable accessibilityRole="button" hitSlop={10} onPress={onClose}><Text style={{color:'#b2b9c4',fontSize:16}}>Done</Text></Pressable></View>
   </View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14,paddingBottom:insets.bottom+24}}>
    <Field label="Search" value={text} onChangeText={setText} placeholder="Name, @handle, town, class or bike" autoCapitalize="none" autoCorrect={false} maxLength={60}/>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}} style={{flexGrow:0,marginHorizontal:-20}}>
     <View style={{width:12}}/><PickChip small label="Following" on={mine} onPress={()=>setMine(v=>!v)}/><PickChip small label="Near me" on={!!near} onPress={()=>void toggleNear()}/><PickChip small label="Any bike" on={!make} onPress={()=>setMake('')}/>{RIDER_SEARCH_MAKES.map(m=><PickChip key={m} small label={m} on={make===m} onPress={()=>setMake(make===m?'':m)}/>)}<View style={{width:12}}/>
    </ScrollView>
    {!!near&&<NearBar miles={near} onMiles={setNear} onUpdate={()=>void area.update()} onRemove={()=>void area.remove().then(ok=>{if(ok)setNear(0);})}/>}
    <Notice text={notice}/>
    {!riders&&!notice&&<Copy>Finding riders…</Copy>}
    {riders&&!riders.length&&<View style={{paddingVertical:28,alignItems:'center',gap:8}}><Icon name="riders" size={36} color="#7d8593" bg="#060609"/><Text style={{color:colors.text,fontSize:16.5,fontWeight:'800'}}>{near?`No riders within ${near} miles yet`:mine?'You’re not following anyone yet':'No riders match'}</Text><Text style={{color:'#adb5c1',fontSize:14,textAlign:'center'}}>{near?'Riders show up here once they set their riding area too. Try a wider distance.':mine?'Turn off Following to see every rider.':'Try a shorter search, or a different bike.'}</Text></View>}
    {riders?.map(r=><View key={r.user_id} style={{flexDirection:'row',alignItems:'center',gap:12}}>
     <Pressable accessibilityRole="button" accessibilityLabel={`View ${riderName(r)}’s profile`} onPress={()=>onRider(r.user_id)} style={({pressed})=>({flex:1,flexDirection:'row',alignItems:'center',gap:12,opacity:pressed?0.7:1})}>
      <Avatar name={riderName(r)} uri={r.avatar_url} size={46}/>
      <View style={{flex:1,gap:1}}>
       <Text numberOfLines={1} style={{color:colors.text,fontSize:15.5,fontWeight:'800'}}>{riderName(r)}{r.race_number?`  #${r.race_number}`:''}</Text>
       <Text numberOfLines={1} style={{color:'#adb5c1',fontSize:13}}>@{r.handle}{r.location?' · '+r.location:''}{r.riding_class?' · '+r.riding_class:''}</Text>
       {!!r.bikes&&<Text numberOfLines={1} style={{color:'#c7ced9',fontSize:13}}>{r.bikes}</Text>}
       {r.miles!=null&&<Text numberOfLines={1} style={{color:'#a9c6f7',fontSize:12.5,fontWeight:'600'}}>{milesAway(r.miles)}</Text>}
      </View>
     </Pressable>
     <FollowButton small riderId={r.user_id} following={r.following} onChange={on=>set(r.user_id,on)} onError={setNotice}/>
    </View>)}
   </ScrollView>
  </View>
 </PageSheet>;
}

/** Gray placeholder cards that gently pulse while the feed or events load, instead of a line of text. */
function SkeletonList({kind}:{kind:'post'|'event'}){
 const pulse=useRef(new Animated.Value(0.45)).current;
 useEffect(()=>{if(motion.reduced)return;const loop=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:0.9,duration:700,useNativeDriver:true}),Animated.timing(pulse,{toValue:0.45,duration:700,useNativeDriver:true})]));loop.start();return()=>loop.stop();},[pulse]);
 const bar=(w:number|`${number}%`,h=12)=><View style={{width:w,height:h,borderRadius:6,backgroundColor:'#20242c'}}/>;
 return <Animated.View accessibilityLabel={kind==='post'?'Loading the feed':'Loading events'} accessibilityRole="progressbar" style={{gap:22,opacity:pulse}}>
  {[0,1,2].slice(0,kind==='post'?2:3).map(i=>kind==='post'
   ?<View key={i} style={{gap:12}}><View style={{flexDirection:'row',gap:10,alignItems:'center'}}><View style={{width:36,height:36,borderRadius:18,backgroundColor:'#20242c'}}/><View style={{gap:7}}>{bar(130)}{bar(90,10)}</View></View>{bar('70%')}<View style={{height:190,borderRadius:14,backgroundColor:'#121418'}}/></View>
   :<View key={i} style={{flexDirection:'row',gap:14,alignItems:'center'}}><View style={{width:46,height:50,borderRadius:10,backgroundColor:'#20242c'}}/><View style={{flex:1,gap:8}}>{bar('75%',14)}{bar('50%',10)}</View></View>)}
 </Animated.View>;
}

/** A list of riders in a sheet: who liked a post or comment (loaded from path), or who is going (given). */
function RiderListSheet({list,onClose,onRider}:{list:{title:string;path?:string;riders?:ListedRider[];footer?:string}|null;onClose:()=>void;onRider:(id:string)=>void}){
 const insets=useSafeAreaInsets();
 const [riders,setRiders]=useState<ListedRider[]|null>(null),[notice,setNotice]=useState('');
 useEffect(()=>{setNotice('');if(!list){setRiders(null);return;}if(list.riders){setRiders(list.riders);return;}setRiders(null);let live=true;
  api<ListedRider[]>(list.path!).then(r=>{if(live)setRiders(r);}).catch(e=>{if(live)setNotice(errorText(e));});return()=>{live=false;};},[list?.path,list?.title]);
 return <PageSheet visible={!!list} animationType="slide" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:colors.bg}}>
   <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:16,paddingTop:Platform.OS==='ios'?14:insets.top+10,paddingBottom:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#262b34'}}>
    <View style={{flex:1}}/><Text style={{color:colors.text,fontSize:17,fontWeight:'800'}}>{list?.title}</Text>
    <View style={{flex:1,alignItems:'flex-end'}}><Pressable accessibilityRole="button" hitSlop={10} onPress={onClose}><Text style={{color:'#b2b9c4',fontSize:16}}>Done</Text></Pressable></View>
   </View>
   <ScrollView contentContainerStyle={{padding:20,gap:14,paddingBottom:insets.bottom+20}}>
    <Notice text={notice}/>
    {riders===null&&!notice&&<ActivityIndicator color={colors.accent}/>}
    {riders?.length===0&&!list?.footer&&<Copy>No one yet.</Copy>}
    {riders?.map(r=><Pressable key={r.user_id} accessibilityRole="button" disabled={r.me} onPress={()=>onRider(r.user_id)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,opacity:pressed?0.6:1})}>
     <Avatar name={riderName(r)} uri={r.avatar_url} size={40}/>
     <View style={{flex:1}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>{r.me?'You':riderName(r)}</Text>{!!(r.riding_class||r.location)&&<Text style={{color:'#9aa2ae',fontSize:13}}>{[r.riding_class,r.location].filter(Boolean).join(' · ')}</Text>}</View>
    </Pressable>)}
    {!!list?.footer&&<Copy>{list.footer}</Copy>}
   </ScrollView>
  </View>
 </PageSheet>;
}
