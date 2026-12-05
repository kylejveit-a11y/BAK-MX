import {ScreenGuard,sendCrashNote} from './crashNote';
import {adSignedUp,startAdMeasure} from './adMeasure';
import * as Application from 'expo-application';
import {SOCIAL_LINKS} from '../../../shared/social';
import {endShareOnSignOut,endRide,readActive} from './RideShare';
import {RideSafetyBanner,RideSafetyHost,RideSafetyOffer,SafetyContactsCard} from './RideSafety';
import {HEADING_OUT} from '../../../shared/ride-share';
import {sessionsFor,trackMinutes,type StoredPractice} from '../../../shared/practice-day';
import {today as calendarToday} from '../../../shared/race-day'; // also registers the safety share link's background task at startup
import Svg,{Defs,LinearGradient,Rect,Stop} from 'react-native-svg';
import {splitFact} from '../../../shared/specs-view';
import {plainName} from '../../../shared/plain-facts';
import {chatTopic} from '../../../shared/chat-topic';
import {SpecsView} from './SpecsScreen';
import {WhereToRide} from './WhereToRide';
import {authErrorText} from '../../../shared/auth-errors';
import {AppleIconButton} from './AppleSignIn';
import {GoogleIconButton,OrDivider} from './GoogleSignIn';
import {claimCode} from './authCodes';
import {checkVin,cleanVin} from '../../../shared/vin';
import {BIKE_EDITIONS,BIKE_MARKETS,sortBikeNames} from '../../../shared/bike-identity';
import {RichText,Disclosure} from './RichText';
import React,{useEffect,useState,createContext,useContext,useCallback,useRef,useMemo} from 'react';
import {AccessibilityInfo,AppState,Alert,Image,Linking,Platform,Share,View,Text,ActivityIndicator,StyleSheet,TextInput,ScrollView,useWindowDimensions} from 'react-native';
import {Pressable} from './Touch';
import {BikeWheel,PickButton} from './Wheel';
import {DateField,recentDays,formatValue} from './DateSheet';
import {BikePhotos,BikeCover,useBikePhotos,HomeBikeCover,StartHereCover} from './BikePhotos';
import {AttachedPhotos,MessagePhotos} from './PhotoUI';
import {chooseSource,pickImages,uploadPhoto,type Photo,pickClipFrames,chooseChatSource} from './photos';
import {COACH_FOCUS,type CoachFocus} from '../../../shared/coach-focus';
import {CoachingList,CompareChips,TriedCard,useCoachingSessions} from './Coaching';
import {success} from './haptics';
import {FloatingTabBar,GlassHeader,HeaderButton,HeaderMessages,useKeyboardHeight} from './Glass';
import {ChatHero,ChatStarters} from './ChatEmpty';
import {chatStarters,applyStarter} from './chatStarters';
import {SafeAreaProvider,useSafeAreaInsets} from 'react-native-safe-area-context';
import {NavigationContainer,DarkTheme,useFocusEffect,useIsFocused,createNavigationContainerRef} from '@react-navigation/native';
import {WHATS_NEW_KEY,WhatsNewCard} from './WhatsNew';
import {TourHost,TourOffer,AppHelpHint,startTour} from './Tour';
import {syncBikeWidget,clearBikeWidget,endGuideActivity,syncNextEventWidget,clearNextEventWidget,endRaceActivity} from './widgets/sync';
import {parseAppLink,takePendingLink,watchPendingLinks,usedLinkTokens,type AppLink} from './appLinks';
import {configureNotifications,registerIfAllowed,enablePushAfterReminder,unregisterPush,watchNotificationTaps} from './push';
import {InviteCard} from './InviteCard';
import {PageSheet} from './PageSheet';
import {CopiedToast,CopyText} from './copy';
import {FindPartCard,MyPartsList,PartOfferLine,openFindPart} from './FindPart';
import {AnswerDetails,DetailSection,FollowUps,ThinkingDots} from './ChatAnswer';
import {followUps,detailCount} from '../../../shared/chat-followups';
import {openPartsTab,takePartsTab,onPartsTab,requestHomeStart,takeHomeStart,onHomeStart,requestAccountPage,takeAccountPage,onAccountPage,type PartsTab} from './menuActions';
import {RideSafetyPanel} from './RideSafety';
import {Raised,RaisedFace,raisedLift,RaisedButton} from './Raised';
import {VoiceProof,useVoiceStatus} from './VoiceProof';
import {onBlueText} from './BlueFace';
import {partOffer,SHOPPING_QUESTION} from '../../../shared/parts-hunter';
import {NotificationsCard} from './NotificationsCard';
import {createBottomTabNavigator,type BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {StatusBar} from 'expo-status-bar';
import {Asset} from 'expo-asset';
import {useFonts} from 'expo-font';
import * as StoreReview from 'expo-store-review';
import {randomUUID} from 'expo-crypto';
import {File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {shareCsv} from './logExport';
import {setRideHoursListener} from './RideRecorder';
import {logFileName,serviceLogCsv} from '../../../shared/log-export';
import {bikeLabel} from '../../../shared/tuning-notes';
import type {Session} from '@supabase/supabase-js';
import {TIER_LABELS,type Bike,type ServiceEvent,type Conversation,type Message,type Claim} from '../../../shared/types';
import {finalDrive,sagPercent,gearingChange,speedKmh,displacementCc,springRateNmm,compressionRatio} from '../../../shared/calculators';
import {ENGINE_CALCULATORS} from '../../../shared/engine-physics';
import {createAttempt} from '../../../shared/create-retry';
import {TRIAL_BLOCKS,TRIAL_BLOCK_SIZE,canCoachClips,CLIP_PRO_NOTE,FREE_BIKES,canAddBike,SECOND_BIKE_TITLE,SECOND_BIKE_MESSAGE,SECOND_BIKE_STATUS,type Tier} from '../../../shared/plans';
import {phaseForDaysOut} from '../../../shared/race-prep';
import {upNext,serviceDueRows,dueLine,intervalWords,type PlanItem} from '../../../shared/service-plan';
import {bikeScope,chatScope,createRequestGate,selectedBikeId,validServiceDate,retryRequest,appendWorkshopContext} from './continuity';
import {readProgress,writeProgress,useProgress,exportProgress,clearProgress} from './localProgress';
import {AnswerNoteBar,ChatNoteBox,NotesList,photoCheckSource,useBikeNotes,useMoveDeviceNotes} from './TuningNotes';
import {photoCheck,type PhotoCheckId} from '../../../shared/tuning-notes';
import {api,apiStream,apiQueued,configured,supabase,ApiError,currentStore} from './api';
import {pending,withPending,isLocal,useConnection} from './offline';
import {applyTheme,motion,LABEL,DISPLAY} from './theme';
import {setHapticsEnabled} from './haptics';
import {RacePlate} from './RacePlate';
import {RacePrepSheet,RacePrepBlock} from './RacePrep';
import {FirstSetupSheet,needsFirstSetup} from './FirstSetup';
import {FirstLoginSetup} from './Welcome';
import {FinishSetupCard} from './FinishSetup';
import {LearnedCard} from './LearnedCard';
import {SharingNoticeCard} from './SharingNotice';
import {shouldShowWelcome,homeLayoutFromAnswers} from '../../../shared/welcome-flow';
import {saveHomeLayout,readHomeLayout} from './HomeBlocks';
import {PracticeDayHome} from './PracticeDay';
import {HomeEditor,useHomeLayout,useRaceDay,readRace,readRaceDay,RaceCountdown,useRaceWidget,daysToGo,RaceDayHome,RaceDayStart,UpNextBlock,CoachingBlock,type HomeBlock} from './HomeBlocks';
import {themeFor,allThemes,type ThemeMode} from '../../../shared/brand-theme';
import {HOW_BAK_WORKS,HOW_BAK_WORKS_CLOSING} from '../../../shared/how-bak-works';
import {APP_GUIDE} from '../../../shared/app-guide';
import {Section,Segmented,MetalMark,MetalBubble,BlueFace,blueLift,Button,Card,Copy,Field,Notice,Page,PageTitle,Select,colors,tint,Brand,Eyebrow,Chip,Tile,TileGrid,EntryTile,AskBar,LinkAction,Icon,WORDMARK,Switch,type IconName,PickChip,usePageBack,BackLink} from './ui';
import {SupportPicker,SupportedBikesScreen} from './BikeSupport';
import WorkshopScreen from './WorkshopScreen';
import {BuildSheet} from './BuildSheet';
import {SharingCard} from './GarageSharing';
import {TriageCard,RideCheckCard,GarageUpdatesCard,AppActionsCard,applyResponseChanges} from './ChatExtras';
import {RodeTrackOffer,TrackReportCard} from './TrackReport';
import type {AppActionHost,AppScreen} from '../../../shared/app-actions';
import type {PostCategory,ThreadSummary} from '../../../shared/rider-types';
import {PlansCard} from './PlansCard';
import {ProScreen} from './ProScreen';
import {LimitCard,ComposerNudge,ChatProLine,usePlanSummary} from './ProMoments';
import {limitCard,composerNudge,valueNudge,isLimitStatus,type LimitCard as LimitState,type UsageView} from '../../../shared/pro-flow';
import {useGuidedJobNative,useNativeVoice,GuidedJobCardNative} from './GuidedJobNative';
import {parseGuidedInput,toSpeech} from '../../../shared/guided-job';
import {mergeGarageDraft} from '../../../shared/garage-updates';
import {AI_CONSENT_VERSION,AI_CONSENT_PREVIOUS,aiConsentUpdatedTitle,aiConsentUpdatedIntro,aiConsentTitle,aiConsentPoints,aiConsentAgree} from '../../../shared/ai-consent';
import type {SetupLog} from '../../../shared/rider-types';
import {garageFieldGroups,buildProgress,multiValues,multiString} from '../../../shared/garage-fields';
import {systemsRecorded,partSystems} from '../../../shared/installed-parts';
import {CommunityScreen,EventsScreen,MessagesScreen,SetupLogCard,PartsCatalogCard,ProfileCard,FeedbackCard,StartRow,FormHead,SetupGuideCard} from './RiderScreens';
import type {RiderRef} from '../../../shared/rider-types';
type Tabs={Home:undefined;Garage:{open?:'edit'|'build'|'notes'|'coaching'|'photos'|'rider';token?:string}|undefined;'Ask BAK':{talkToken?:string;photoCheck?:PhotoCheckId;photoCheckToken?:string;mode?:Conversation['mode'];troubleToken?:string;context?:string;contextToken?:string;contextBikeId?:string;prompt?:string;promptToken?:string;camera?:string;clip?:string;thread?:string;threadToken?:string}|undefined;Maintenance:{bike?:string;token?:string}|undefined;Account:undefined;Setup:{note?:string;noteToken?:string;reportToken?:string}|undefined;Learn:undefined;Specs:undefined;Ride:{id?:string;token?:string;map?:boolean}|undefined;Workshop:undefined;Bikes:undefined;Community:{rider?:string;riderToken?:string;draft?:{category:PostCategory;body:string;photoIds?:string[]};draftToken?:string}|undefined;Events:undefined;Messages:{rider?:RiderRef}|undefined;Help:undefined;Pro:undefined};
const Tab=createBottomTabNavigator<Tabs>();
// Siri, Shortcuts and the Action button open screens through these links (see appLinks.ts).
const navRef=createNavigationContainerRef<Tabs>();
/** No bike yet: say so and take the rider straight to adding one. */
function NoBike({what='to begin'}:{what?:string}){const{bikesLoaded,bikesError,reload}=useContext(Ctx);
 // Until /api/bikes has answered there is no knowing whether the rider has a bike: a spinner, not "Add your motorcycle".
 if(!bikesLoaded)return bikesError?<View style={{gap:10}}><Notice text={bikesError}/><Button secondary title="Retry Garage connection" onPress={()=>void reload().catch(()=>{})}/></View>:<View style={{paddingVertical:20,alignItems:'center'}}><ActivityIndicator color={colors.accent}/></View>;
 // The same hazy rider photo as Home, so every screen before the first bike invites rather than blocks.
 return <View style={{gap:10}}><StartHereCover onAdd={()=>{if(navRef.isReady())navRef.navigate('Garage');}}/><Text style={{color:'#9aa2ae',fontSize:13,textAlign:'center'}}>{`Add your bike ${what}.`}</Text></View>;}let queuedLink:AppLink|null=null,initialLinkSeen=false;
function openAppLink(link:AppLink){if(!navRef.isReady()){queuedLink=link;return;}queuedLink=null;const token=randomUUID();
 if(link.screen==='ask')navRef.navigate('Ask BAK',{mode:'ask',prompt:link.question,promptToken:token});
 else if(link.screen==='snap')navRef.navigate('Ask BAK',{camera:token});
 else if(link.screen==='setup')navRef.navigate('Setup',{note:link.note,noteToken:token});
 else if(link.screen==='trackReport')navRef.navigate('Setup',{reportToken:token});
 else if(link.screen==='ride')navRef.navigate('Ride',{id:link.id??undefined,map:link.map,token});
 // From a notification: the thread with that rider, the community, events, or the service log for that bike.
 else if(link.screen==='messages')navRef.navigate('Messages',link.with?{rider:{user_id:link.with,handle:link.handle,display_name:link.name,location:'',riding_class:''}}:undefined);
 else if(link.screen==='community')navRef.navigate('Community',link.rider?{rider:link.rider,riderToken:token}:undefined);
 else if(link.screen==='events')navRef.navigate('Events');
 else navRef.navigate('Maintenance',link.bike?{bike:link.bike,token}:undefined);}
function useAppLinks(){useEffect(()=>{const open=(raw:string|null)=>{const link=raw?parseAppLink(raw):null;if(link)openAppLink(link);};const pending=()=>open(takePendingLink());pending();const stop=watchPendingLinks(pending);const active=AppState.addEventListener('change',s=>{if(s==='active')pending();});const url=Linking.addEventListener('url',({url})=>open(url));if(!initialLinkSeen){initialLinkSeen=true;Linking.getInitialURL().then(open).catch(()=>{});}
 // Notifications: shown while open, this phone's token kept current if already allowed (never asked here), taps open their screen.
 configureNotifications();void registerIfAllowed();const taps=watchNotificationTaps(open);
 return()=>{stop();active.remove();url.remove();taps();};},[]);}
import {garageModels as models,garageModelYears} from '../../../shared/garage-models';
const opts=(values:string[])=>values.map(value=>({value,label:value}));
import {userErrorText} from '../../../shared/user-error';
// Only messages we wrote (or the API sent) reach the rider; a raw code failure reads as our fault, not theirs.
const errorText=(e:unknown)=>userErrorText(e);
const num=(v:string)=>{if(!v.trim())return null;const n=Number(v);if(!Number.isFinite(n)||n<0)throw new Error('Hours must be zero or greater.');return n;};
const Ctx=createContext<{session:Session;bikes:Bike[];bikesLoaded:boolean;bikesError:string;bike:Bike|undefined;select:(id:string)=>void;reload:()=>Promise<void>;colorMode:ThemeMode;setColorMode:(m:ThemeMode)=>void;setThemeMake:(make:string|null|undefined)=>void;/** rider messages not yet read, for the header badge */unread:number;refreshUnread:()=>void }>(null!);
/** Home: the same bike sheet as the Garage ("Your bikes"), so switching looks and works the same everywhere. */
function SwitchBike(){const c=useContext(Ctx);if(!c.bike||c.bikes.length<2)return null;
 // The bike's name is already the title right above; this only offers the switch.
 return <PickButton title="Your bikes" accessibilityLabel={`Switch bike. ${c.bikes.length} bikes`} value={c.bike.id} options={c.bikes.map(b=>({value:b.id,label:b.nickname||`${b.model_year} ${b.manufacturer} ${b.model}`}))} onChange={v=>c.select(v)}>
  <View style={{flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start'}}><Icon name="moto" size={16} color={colors.accent}/><Text style={{color:colors.text,fontSize:15,fontWeight:'700'}}>Switch bike</Text><Text style={{color:colors.muted,fontSize:14}}>· {c.bikes.length} bikes</Text><Icon name="chevronDown" size={13} color="#8f97a4"/></View>
 </PickButton>;}
/** Edition or market: a picker of the values BAK's data knows, with "Other" opening a text box so an unlisted one is kept as typed. */
function EditionPick({label,value,options,disabled,onChange}:{label:string;value:string;options:{value:string;label:string}[];disabled:boolean;onChange:(v:string)=>void}){
 const listed=options.some(o=>o.value===value);const [other,setOther]=useState(!listed);
 const pick=(v:string)=>{if(v==='__other'){setOther(true);return;}setOther(false);onChange(v);};
 return <View style={{gap:6}}><Select disabled={disabled} label={label} value={other||!listed?'__other':value} options={[...options,{value:'__other',label:'Other…'}]} onChange={pick}/>{(other||!listed)&&<Field editable={!disabled} label={`${label} (as written on the bike)`} value={value} onChangeText={onChange}/>}</View>;
}
function BikeSelect(){const c=useContext(Ctx);return c.bikes.length?<Select inline label="Current bike" value={c.bike?.id??''} options={c.bikes.map(b=>({value:b.id,label:`${b.model_year} ${b.manufacturer} ${b.model}`}))} onChange={c.select}/>:<NoBike/>}
export default function App(){const [fontsReady,fontError]=useFonts({KronaOne:require('../assets/fonts/KronaOne-Regular.ttf'),Michroma:require('../assets/fonts/Michroma-Regular.ttf')});const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true),[recovery,setRecovery]=useState(false),[error,setError]=useState('');useEffect(()=>{void Asset.fromModule(WORDMARK).downloadAsync().catch(()=>{});},[]);/* Ad measurement starts a moment after the app is on screen (Apple shows its prompt only then), and tries again if the app was not in front. */useEffect(()=>{const t=setTimeout(()=>void startAdMeasure(),1500);const sub=AppState.addEventListener('change',st=>{if(st==='active')void startAdMeasure();});return()=>{clearTimeout(t);sub.remove();};},[]);useEffect(()=>{if(!supabase){setLoading(false);return;}const client=supabase;client.auth.getSession().then(({data,error})=>{if(error)setError(error.message);setSession(data.session);setLoading(false);}).catch(e=>{setError(errorText(e));setLoading(false);});const {data}=client.auth.onAuthStateChange((event,next)=>{setSession(next);if(event==='SIGNED_IN'&&next)adSignedUp(next.user.id,next.user.created_at);if(!next){clearBikeWidget();endGuideActivity();clearNextEventWidget();endRaceActivity();}if(event==='PASSWORD_RECOVERY')setRecovery(true);});const handle=async(url:string)=>{try{const parsed=new URL(url);
  // Website: Google sends the rider back to bakmx.com?code=…; swap it, then take the code out of the address bar.
  const webReturn=Platform.OS==='web'&&parsed.protocol==='https:'&&parsed.searchParams.has('code')&&parsed.pathname==='/';
  if(webReturn)try{window.history.replaceState(null,'',parsed.origin+'/');}catch{}
  if(!webReturn&&(parsed.protocol!=='bakmx:'||parsed.hostname!=='auth'))return;const q=parsed.searchParams;const code=q.get('code');if(q.get('error_description'))throw new Error(q.get('error_description')!);if(code&&claimCode(code)){const {error}=await client.auth.exchangeCodeForSession(code);if(error)throw error;if(parsed.pathname.includes('recovery')||parsed.host==='auth'&&q.get('type')==='recovery')setRecovery(true);}}catch(e){setError(errorText(e));}};Linking.getInitialURL().then(url=>{if(url)return handle(url);}).catch(e=>setError(errorText(e)));const link=Linking.addEventListener('url',({url})=>void handle(url));if(AppState.currentState==='active')client.auth.startAutoRefresh();const active=AppState.addEventListener('change',state=>state==='active'?client.auth.startAutoRefresh():client.auth.stopAutoRefresh());return()=>{data.subscription.unsubscribe();link.remove();active.remove();client.auth.stopAutoRefresh();};},[]);return <SafeAreaProvider><StatusBar style="light"/>{loading||(!fontsReady&&!fontError)?<View style={{flex:1,justifyContent:'center',backgroundColor:colors.bg}}><ActivityIndicator color={colors.accent}/></View>:!configured?<Page title="BAK MX"><Card><Notice text="This build has not been connected to BAK MX services. Sign-in and AI are unavailable until deployment is configured."/></Card></Page>:!session||recovery?<Auth recovery={recovery} done={()=>setRecovery(false)} initialError={error}/>:<Workshop key={session.user.id} session={session}/>}</SafeAreaProvider>}
/** First open on this phone: what BAK MX does, before any form. Shown once; "I have an account" goes straight to sign in. */
function Welcome({onStart,onSignIn}:{onStart:()=>void;onSignIn:()=>void}){
 const rows:[IconName,string,string][]=[
  ['chat','Ask BAK about your exact bike','Say what it’s doing in your own words. Answers come from your bike’s published specs and what’s on it now.'],
  ['flag','Race day, handled','A starting setup for the track and the forecast, your prep list, and quick answers between motos.'],
  ['moto','Your Garage','Build sheet, service hours and every setup change and how it rode, in one place.'],
 ];
 return <Page title="" safeTop><View style={{gap:26,paddingTop:8}}>
  <Brand compact/>
  <View style={{gap:10}}><Text style={{color:colors.text,...DISPLAY,fontSize:29,lineHeight:38,letterSpacing:0}}>Know what works.{'\n'}<Text style={{color:'#7a8291'}}>Before your next ride.</Text></Text>
   <Copy>The setup and service know-how for your bike, in your pocket at the track.</Copy></View>
  <View style={{gap:20}}>{rows.map(([icon,title,line])=><View key={title} style={{flexDirection:'row',gap:14,alignItems:'flex-start'}}>
   
   <View style={{flex:1,gap:3}}><Text style={{color:colors.text,fontSize:17,fontWeight:'800'}}>{title}</Text><Text style={{color:colors.muted,fontSize:14.5,lineHeight:20}}>{line}</Text></View>
  </View>)}</View>
  <View style={{gap:14,paddingTop:6}}>
   <Button title="Get started" onPress={onStart}/>
   <Pressable accessibilityRole="button" onPress={onSignIn} hitSlop={8} style={{alignSelf:'center',paddingVertical:6}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'600'}}>I have an account · <Text style={{color:colors.text}}>Sign in</Text></Text></Pressable>
  </View>
 </View></Page>;
}
const DEVICE='device';
/** After a rider's 5th, 25th and 60th useful answer, ask iOS / Google Play to show their rating sheet. The store decides whether it
 *  actually appears (Apple shows it at most three times a year) and never says what the rider chose; nothing else is ever shown. */
function maybeAskForReview(kind?:string){if(kind!=='answer')return;try{const n=(readProgress<number>(DEVICE,'answers',0)||0)+1;writeProgress(DEVICE,'answers',n);
 if([5,25,60].includes(n))void StoreReview.isAvailableAsync().then(ok=>ok&&StoreReview.hasAction()).then(ok=>{if(ok)return StoreReview.requestReview();}).catch(()=>{});}catch{}}
type PendingBike={make:string;model:string;year:string};
/** Account › Email and password. A new email is confirmed from both inboxes (Supabase "secure email change"); a new password
 *  takes effect at once and Supabase sends the "password changed" notice. Riders who joined with Apple can add a password here. */
function SignInCard({email}:{email:string}){
 const [pw,setPw]=useState(''),[show,setShow]=useState(false),[newEmail,setNewEmail]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[warn,setWarn]=useState(false);
 const run=async(f:()=>Promise<string>)=>{if(busy)return;setBusy(true);setNotice('');try{const m=await f();setWarn(false);setNotice(m);}catch(e){setWarn(true);setNotice(authErrorText(e));}finally{setBusy(false);}};
 const savePw=()=>run(async()=>{if(pw.length<8)throw new Error('Use at least 8 characters for your password.');const r=await supabase!.auth.updateUser({password:pw});if(r.error)throw r.error;setPw('');return 'Password changed. Use it next time you sign in.';});
 const saveEmail=()=>run(async()=>{const e=newEmail.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))throw new Error('Enter a valid email address.');if(e.toLowerCase()===email.toLowerCase())throw new Error('That is already your email.');const r=await supabase!.auth.updateUser({email:e},{emailRedirectTo:'bakmx://auth/confirm'});if(r.error)throw r.error;setNewEmail('');return `Almost done: tap the confirm link sent to ${e}${email?` and the one sent to ${email}`:''}. Your email changes once it's confirmed.`;});
 return <View style={{gap:16}}>
  <View style={{gap:8}}><Field label="New password" secureTextEntry={!show} autoComplete="new-password" placeholder="At least 8 characters" value={pw} onChangeText={setPw}/>
   <Pressable accessibilityRole="button" accessibilityLabel={show?'Hide password':'Show password'} hitSlop={10} onPress={()=>setShow(v=>!v)} style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name={show?'eyeOff':'eye'} size={16} color={colors.muted}/><Text style={{color:colors.muted,fontSize:13,fontWeight:'600'}}>{show?'Hide password':'Show password'}</Text></Pressable>
   <Button secondary disabled={busy||!pw} title="Change password" onPress={()=>void savePw()}/></View>
  <View style={{gap:8}}><Field label="New email" keyboardType="email-address" autoComplete="email" autoCapitalize="none" placeholder="you@example.com" value={newEmail} onChangeText={setNewEmail}/>
   <Button secondary disabled={busy||!newEmail.trim()} title="Change email" onPress={()=>void saveEmail()}/></View>
  <Notice text={notice} tone={warn?'warn':undefined}/>
 </View>;
}
/** Apple (iPhone) and Google under one "or" line. */
function OtherSignIn({mode,busy,setBusy,onError,clear}:{mode:'login'|'signup';busy:boolean;setBusy:(b:boolean)=>void;onError:(e:unknown)=>void;clear:()=>void}){
 const start=()=>{setBusy(true);clear();},stop=()=>setBusy(false);
 // The line, then the other ways in as round logo buttons in one row (Apple first, the same size as Google).
 return <View style={{gap:16,paddingTop:4}}><OrDivider label={mode==='signup'?'or sign up with':'or continue with'}/><View style={{flexDirection:'row',justifyContent:'center',gap:22}}><AppleIconButton mode={mode} busy={busy} onStart={start} onDone={stop} onError={onError}/><GoogleIconButton mode={mode} busy={busy} onStart={start} onDone={stop} onError={onError}/></View></View>;
}
function Auth({recovery,done,initialError}:{recovery:boolean;done:()=>void;initialError:string}){
 // Signed out there is no rider's bike: the sign-in screens always use BAK's own colours, never the last rider's make.
 useState(()=>{applyTheme(themeFor(null,'bak'));return 0;});
 // Three separate screens: sign in, create an account, reset password. Switching never submits anything.
 const[welcome,setWelcome]=useState(()=>!recovery&&readProgress<boolean>(DEVICE,'welcome-seen',false)!==true);
 const[mode,setMode]=useState<'login'|'signup'|'reset'>('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[notice,setNotice]=useState(initialError),[warn,setWarn]=useState(!!initialError),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[code,setCode]=useState(''),[showPw,setShowPw]=useState(false),[resent,setResent]=useState(0);
 // The bike a rider checks before signing up is kept on this phone and starts their Garage.
 const[pick,setPickState]=useState<PendingBike|null>(()=>readProgress<PendingBike|null>(DEVICE,'pending-bike',null));
 const setPick=(b:PendingBike)=>{setPickState(b);try{writeProgress(DEVICE,'pending-bike',b);}catch{}};
 const leaveWelcome=(m:'login'|'signup')=>{try{writeProgress(DEVICE,'welcome-seen',true);}catch{}setWelcome(false);go(m);};
 useEffect(()=>{if(initialError){setNotice(initialError);setWarn(true);}},[initialError]);
 const go=(m:typeof mode)=>{setMode(m);setNotice('');setSent(false);};
 async function act(kind:'login'|'signup'|'reset'|'update'){if(busy)return;setBusy(true);setNotice('');try{if(kind!=='update'&&!email.trim())throw new Error('Enter your email address.');if(kind!=='reset'&&!password)throw new Error(kind==='signup'?'Choose a password.':'Enter your password.');if((kind==='signup'||kind==='update')&&password.length<8)throw new Error('Use at least 8 characters for your password.');if(kind==='update'){const r=await supabase!.auth.updateUser({password});if(r.error)throw r.error;done();return;}const r=kind==='reset'?await supabase!.auth.resetPasswordForEmail(email.trim(),{redirectTo:'bakmx://auth/recovery'}):kind==='signup'?await supabase!.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:'bakmx://auth/confirm'}}):await supabase!.auth.signInWithPassword({email:email.trim(),password});if(r.error)throw r.error;if(kind==='signup'&&'session' in r.data&&r.data.session)return;if(kind!=='login'){setSent(true);setWarn(false);setNotice(kind==='reset'?'Check your email for a link to set a new password.':'We sent a 6-digit code to your email. Enter it here, or tap the link in the email on this phone.');}}catch(e){setWarn(true);setNotice(authErrorText(e));}finally{setBusy(false);}}
 // The confirm email carries a link and a 6-digit code: the code works when the email is opened on another device.
 async function verify(){if(busy)return;const t=code.replace(/\D/g,'');if(t.length<6){setWarn(true);setNotice('Enter the 6-digit code from the email.');return;}setBusy(true);setNotice('');try{const r=await supabase!.auth.verifyOtp({email:email.trim(),token:t,type:'signup'});if(r.error)throw r.error;}catch(e){setWarn(true);setNotice(authErrorText(e));}finally{setBusy(false);}}
 async function resend(){if(busy)return;setBusy(true);setNotice('');try{const r=await supabase!.auth.resend({type:'signup',email:email.trim(),options:{emailRedirectTo:'bakmx://auth/confirm'}});if(r.error)throw r.error;setResent(n=>n+1);setWarn(false);setNotice('New code sent. Check your inbox and spam folder.');}catch(e){setWarn(true);setNotice(authErrorText(e));}finally{setBusy(false);}}
 const openMail=()=>{void Linking.openURL(Platform.OS==='ios'?'message://':'mailto:').catch(()=>{setWarn(true);setNotice('Open your email app and look for the email from BAK MX.');});};
 if(welcome)return <Welcome onStart={()=>leaveWelcome('signup')} onSignIn={()=>leaveWelcome('login')}/>;
 const title=recovery?'Reset password':mode==='signup'?'Create your account':mode==='reset'?'Forgot password':'Sign in';
 const lead=recovery?'Choose a new password for your BAK account.':mode==='signup'?(pick?`Your ${pick.year} ${pick.make} ${pick.model} goes straight into your Garage. Then ask BAK anything about it.`:'Your Garage, setup and service logs, the community, and Ask BAK for your exact bike.'):mode==='reset'?'Enter the email you signed up with and we’ll send you a link to set a new password.':'Welcome back: your bike, your chats, your setup log.';
 const terms=mxPage(process.env.EXPO_PUBLIC_TERMS_URL,'terms'),privacy=mxPage(process.env.EXPO_PUBLIC_PRIVACY_URL,'privacy');
 const message=<Notice text={notice} tone={warn?'warn':undefined}/>;
 return <Page title="" safeTop><View style={{gap:22,paddingTop:8,paddingBottom:6,alignItems:'center'}}><Brand compact center/><View style={{gap:8,alignItems:'center'}}><Text style={{color:colors.text,fontSize:34,fontWeight:'800',letterSpacing:-1.1,textAlign:'center'}}>{title}</Text><Text style={{color:'#b7bfca',fontSize:15.5,lineHeight:22,textAlign:'center'}}>{lead}</Text></View></View>
  {!recovery&&<Field center label="Email" keyboardType="email-address" autoComplete="email" autoCapitalize="none" placeholder="you@example.com" value={email} onChangeText={setEmail}/>}
  {(recovery||mode!=='reset')&&<View style={{gap:6}}><Field center label={recovery?'New password':'Password'} secureTextEntry={!showPw} autoComplete={recovery||mode==='signup'?'new-password':'current-password'} placeholder={recovery||mode==='signup'?'Choose a password':'Your password'} value={password} onChangeText={setPassword}/><Pressable accessibilityRole="button" accessibilityLabel={showPw?'Hide password':'Show password'} hitSlop={10} onPress={()=>setShowPw(v=>!v)} style={{alignSelf:'center',flexDirection:'row',alignItems:'center',gap:6,paddingVertical:2}}><Icon name={showPw?'eyeOff':'eye'} size={16} color={colors.muted}/><Text style={{color:colors.muted,fontSize:13,fontWeight:'600'}}>{showPw?'Hide password':'Show password'}</Text></Pressable>{(recovery||mode==='signup')&&<Text style={{color:password&&password.length<8?'#f5cf72':'#7d8593',fontSize:12.5,textAlign:'center'}}>{password&&password.length<8?`${8-password.length} more ${8-password.length===1?'character':'characters'}`:'At least 8 characters. A short phrase is easy to remember.'}</Text>}</View>}
  {message}
  {recovery?<Button disabled={busy} title={busy?'Please wait…':'Save new password'} onPress={()=>void act('update')}/>
  :mode==='login'?<><Button disabled={busy} title={busy?'Please wait…':'Sign in'} onPress={()=>void act('login')}/><View style={{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:28,paddingTop:2}}><Pressable accessibilityRole="button" disabled={busy} hitSlop={8} onPress={()=>go('signup')}><Text style={{color:colors.text,fontWeight:'700'}}>Create an account</Text></Pressable><Pressable accessibilityRole="button" disabled={busy} hitSlop={8} onPress={()=>go('reset')}><Text style={{color:colors.muted,fontWeight:'600'}}>Forgot password?</Text></Pressable></View><OtherSignIn mode="login" busy={busy} setBusy={setBusy} onError={e=>{setWarn(true);setNotice(authErrorText(e));}} clear={()=>setNotice('')}/></>
  :<>{!sent&&<Button disabled={busy} title={busy?'Please wait…':mode==='signup'?'Create account':'Send reset link'} onPress={()=>void act(mode)}/>}
   {mode==='signup'&&sent&&<View style={{gap:12}}>
    <Field center label="6-digit code" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={8} placeholder="123456" value={code} onChangeText={v=>setCode(v.replace(/\D/g,''))}/>
    <Button disabled={busy} title={busy?'Please wait…':'Confirm my account'} onPress={()=>void verify()}/>
    <View style={{flexDirection:'row',justifyContent:'center',gap:28}}>
     <Pressable accessibilityRole="button" disabled={busy} hitSlop={8} onPress={openMail}><Text style={{color:colors.text,fontWeight:'700'}}>Open Mail</Text></Pressable>
     <Pressable accessibilityRole="button" disabled={busy||resent>=3} hitSlop={8} onPress={()=>void resend()}><Text style={{color:resent>=3?'#6d7480':colors.muted,fontWeight:'600'}}>Resend code</Text></Pressable>
    </View></View>}
   {mode==='signup'&&!sent&&<OtherSignIn mode="signup" busy={busy} setBusy={setBusy} onError={e=>{setWarn(true);setNotice(authErrorText(e));}} clear={()=>setNotice('')}/>}
   {mode==='signup'&&<Text style={{color:colors.muted,fontSize:13,lineHeight:19}}>You must be 13 or older. By creating an account you agree to the <Text style={{color:colors.text}} onPress={()=>{if(terms)void Linking.openURL(terms).catch(()=>{});}}>Terms</Text> and <Text style={{color:colors.text}} onPress={()=>{if(privacy)void Linking.openURL(privacy).catch(()=>{});}}>Privacy Policy</Text>.</Text>}
   <Pressable accessibilityRole="button" disabled={busy} hitSlop={8} onPress={()=>go('login')}><Text style={{color:colors.text,fontWeight:'700'}}>{mode==='signup'?'Have an account? Sign in':'Back to sign in'}</Text></Pressable></>}
  {!recovery&&mode==='login'&&<SupportPicker pick={pick} onPick={setPick} onStart={()=>go('signup')}/>}
  {!recovery&&mode==='signup'&&!sent&&<View style={{gap:14,paddingTop:8}}>
   <SupportPicker pick={pick} onPick={setPick} title={pick?'Your bike':'Check your bike first'}/>
   <View style={{gap:8}}><Eyebrow>FREE TO START</Eyebrow><Text style={{color:colors.muted,fontSize:14,lineHeight:20}}>{`${TRIAL_BLOCKS} sets of ${TRIAL_BLOCK_SIZE} Ask BAK questions, plus your Garage, service and setup logs, race-day prep, the community and events. Premium and Pro add more questions; the plans are in Account, and nothing is charged unless you choose one.`}</Text></View>
  </View>}</Page>}
function Workshop({session}:{session:Session}){const headerTop=useSafeAreaInsets().top;const[bikes,setBikes]=useState<Bike[]>([]),[id,setId]=useState(()=>readProgress(session.user.id,'active-bike','')),[error,setError]=useState('');const selected=useRef(id);const select=(next:string)=>{selected.current=next;setId(next);try{writeProgress(session.user.id,'active-bike',next);}catch{setError('Your bike selection could not be saved on this device.');}};const alive=useAlive(),loads=useRef(createRequestGate()),bikesLoaded=useRef(false),[loadedOnce,setLoadedOnce]=useState(false);const reload=useCallback(async()=>{const ticket=loads.current.begin();try{const data=await api<Bike[]>('/api/bikes');if(!alive.current||!loads.current.accepts(ticket))return;bikesLoaded.current=true;setBikes(data);setLoadedOnce(true);setError('');select(selectedBikeId(data,selected.current));}catch(e){if(alive.current&&loads.current.accepts(ticket))setError(errorText(e));throw e;}},[]);useEffect(()=>{void reload().catch(()=>{});},[reload]);useAppLinks();useEffect(()=>{void sendCrashNote();},[]);/* New rider messages: fetched once here, shown as the badge on the header's Messages button on every screen. Read again when the app comes back, when the rider leaves Messages, and at most every 30 s as they move between screens. */const [unread,setUnread]=useState(0),unreadAt=useRef(0),lastRoute=useRef('');const refreshUnread=useCallback(()=>{unreadAt.current=Date.now();api<ThreadSummary[]>('/api/threads').then(t=>{if(alive.current)setUnread(t.reduce((n,x)=>n+(x.unread||0),0));}).catch(()=>{});},[]);useEffect(()=>{refreshUnread();},[refreshUnread]);const onRoute=()=>{const name=navRef.isReady()?navRef.getCurrentRoute()?.name??'':'',prev=lastRoute.current;lastRoute.current=name;if(name===prev)return;if(prev==='Messages'||Date.now()-unreadAt.current>30000)refreshUnread();};/* Tuning notes kept on this phone move to the account on the first launch after the update. */useMoveDeviceNotes(session.user.id,bikes);const shown=bikes.find(b=>b.id===id),shownRef=useRef(shown);const [colorMode,setColorModeState]=useState<ThemeMode>(()=>readProgress(session.user.id,'app-color','bike') as ThemeMode);const setColorMode=(m:ThemeMode)=>{setColorModeState(m);try{writeProgress(session.user.id,'app-color',m);}catch{}};const [themeMake,setThemeMake]=useState<string|null|undefined>(undefined);useState(()=>{setHapticsEnabled(readProgress(session.user.id,'haptics',true));motion.chosen=readProgress(session.user.id,'reduce-motion',false);return 0;});useEffect(()=>{void AccessibilityInfo.isReduceMotionEnabled().then(v=>{motion.system=v;}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',v=>{motion.system=v;});return()=>sub.remove();},[]);applyTheme(themeFor(themeMake!==undefined?themeMake:shown?.manufacturer,colorMode));shownRef.current=shown;useEffect(()=>{if(bikesLoaded.current)void syncBikeWidget(shown);},[shown?.id,shown?.engine_hours,shown?.updated_at,bikes.length]);/* The Next event widget: the rider's events and today's race-day status. */useEffect(()=>{void syncNextEventWidget(readRace(session.user.id));},[]);useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s!=='inactive'&&bikesLoaded.current)void syncBikeWidget(shownRef.current);if(s==='active'){void syncNextEventWidget(readRace(session.user.id));refreshUnread();}/* back in the app: a quick read also sends anything logged with no signal */if(s==='active'&&bikesLoaded.current)void reload().catch(()=>{});});return()=>sub.remove();},[]);return <Ctx.Provider value={{session,bikes,bikesLoaded:loadedOnce,bikesError:error,bike:bikes.find(b=>b.id===id),select,reload,colorMode,setColorMode,setThemeMake,unread,refreshUnread}}><NavigationContainer ref={navRef} onStateChange={onRoute} onReady={()=>{lastRoute.current=navRef.getCurrentRoute()?.name??'';if(queuedLink)openAppLink(queuedLink);}} theme={{...DarkTheme,colors:{...DarkTheme.colors,primary:colors.accent,background:colors.bg,card:colors.bg,text:colors.text,border:colors.line}}}><View style={{flex:1}}>{/* Garage could not be reached: shown under the status bar with the page gutter, never at y=0. */}{error&&<View style={{paddingTop:headerTop+8,paddingHorizontal:20,gap:8}}><Notice text={error}/><Button secondary title="Retry Garage connection" onPress={()=>void reload().catch(()=>{})}/></View>}<ScreenGuard><Tab.Navigator backBehavior="history" tabBar={p=><FloatingTabBar {...p}/>} screenOptions={({navigation,route})=>({headerTransparent:true,headerStyle:{height:headerTop+58},headerRightContainerStyle:{paddingRight:2},headerBackground:()=><GlassHeader/>,headerShadowVisible:false,headerRight:()=><HeaderRight screen={route.name} open={to=>navigation.navigate(to as never)}/>,headerTintColor:colors.text,headerTitle:HeaderBrand,headerTitleAlign:'left'})}><Tab.Screen name="Home" component={Home}/><Tab.Screen name="Garage" component={Garage}/><Tab.Screen name="Ask BAK" component={Chat} options={{tabBarLabel:"Chat"}}/><Tab.Screen name="Community" component={CommunityTab}/><Tab.Screen name="Events" component={EventsTab}/><Tab.Screen name="Messages" component={MessagesTab} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Maintenance" component={Maintenance} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Account" component={Account} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Workshop" component={WorkshopJob} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Setup" component={Setup} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Bikes" component={SupportedBikesScreen} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Learn" component={Learn} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Specs" component={Specs} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Ride" component={Ride} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Help" component={HowBakWorks} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/><Tab.Screen name="Pro" component={ProScreen} options={{tabBarButton:()=>null,tabBarItemStyle:{display:'none'}}}/></Tab.Navigator></ScreenGuard></View></NavigationContainer><CopiedToast/><TourHost navigate={tab=>{if(navRef.isReady())navRef.navigate(tab as never);}}/><RideSafetyHost/></Ctx.Provider>}
function CommunityTab({navigation,route}:BottomTabScreenProps<Tabs,'Community'>){const{bike}=useContext(Ctx);return <CommunityScreen bike={bike} draft={route.params?.draft} draftToken={route.params?.draftToken} showRider={route.params?.rider} showRiderToken={route.params?.riderToken} onMessage={rider=>navigation.navigate('Messages',{rider})}/>;}
function EventsTab({navigation}:BottomTabScreenProps<Tabs,'Events'>){return <EventsScreen onMessage={rider=>navigation.navigate('Messages',{rider})}/>;}
function MessagesTab({navigation,route}:BottomTabScreenProps<Tabs,'Messages'>){return <MessagesScreen startWith={route.params?.rider} onStarted={()=>navigation.setParams({rider:undefined})}/>;}
function WorkshopJob({navigation}:BottomTabScreenProps<Tabs,'Workshop'>){const{bike,session}=useContext(Ctx);return <WorkshopScreen bike={bike} ownerId={session.user.id} onAddBike={()=>navigation.navigate('Garage')} onPhotoCheck={check=>navigation.navigate('Ask BAK',{mode:'ask',photoCheck:check,photoCheckToken:randomUUID()})} onAsk={context=>{if(bike)navigation.navigate('Ask BAK',{mode:'ask',context:`Help me with this workshop step on my ${bike.model_year} ${bike.manufacturer} ${bike.model}, ${bike.variant}, ${bike.region}.\n\n${context}`,contextToken:randomUUID(),contextBikeId:bike.id});}}/>;}
/** The team's own account: app_metadata is set only by us with the service key and arrives signed in the session. */
const isStaff=(session:{user:{app_metadata?:Record<string,unknown>}})=>session.user.app_metadata?.staff===true;
/** First-login setup, shown once to an account with no bike (see Welcome.tsx). Lives on Home because Home is where a new
 *  rider lands; it covers the whole screen until they finish or skip. */
function WelcomeGate({toGarage,toAsk}:{toGarage:()=>void;toAsk:(question:string)=>void}){
 const{bikes,session,bikesLoaded,select,reload,colorMode,setColorMode}=useContext(Ctx),account=session.user.id;
 const [done,setDone]=useProgress(account,'welcome-v1',false),[name,setNameState]=useProgress(account,'rider-name',readProgress<string>(DEVICE,'apple-name','').trim().split(/\s+/)[0]??''),[started,setStarted]=useState(false);
 // The name also pre-fills the rider profile form later (it reads the same key Sign in with Apple fills).
 const setName=(n:string)=>{setNameState(n);if(n&&!readProgress<string>(DEVICE,'apple-name',''))try{writeProgress(DEVICE,'apple-name',n);}catch{}};
 // The BAK MX team account (marked by us on the server, never by the rider) has no bike and skips first-login setup.
 const show=!isStaff(session)&&shouldShowWelcome({done,bikesLoaded,bikeCount:bikes.length,started});
 useEffect(()=>{if(show&&!started)setStarted(true);},[show,started]);
 if(!show)return null;
 const finish=(how:'tour'|'app'|'skipped')=>{setDone(true);try{writeProgress(account,'tour-offer-v1',{answered:true});writeProgress(account,WHATS_NEW_KEY,{dismissed:true,opens:0});}catch{}if(how==='tour')setTimeout(startTour,350);};
 return <FirstLoginSetup visible name={name} onName={setName} colorMode={colorMode} setColorMode={setColorMode}
  onBike={async b=>{await reload().catch(()=>{});select(b.id);}} onShopping={()=>{try{writeProgress(account,'still-shopping',true);}catch{}}}
  onHome={a=>saveHomeLayout(account,homeLayoutFromAnswers(readHomeLayout(account),a))}
  onUnlisted={()=>{setDone(true);toGarage();}} onFinish={finish}
  // First question straight from setup: setup closes (the rest is on Home's finish-setup card) and the question is sent.
  onAsk={q=>{finish('app');toAsk(q);}}/>;
}
function Home({navigation}:BottomTabScreenProps<Tabs,'Home'>){const{bike,bikes,session,bikesLoaded,bikesError,select,reload}=useContext(Ctx);
 const homeVoice=useVoiceStatus(),talkReady=!!homeVoice&&homeVoice.why!=='not_in_test';
 const {layout,save,reset}=useHomeLayout(session.user.id),{race,start,end,isToday,upcoming,setNext}=useRaceDay(session.user.id),[editing,setEditing]=useState(false),[starting,setStarting]=useState<false|'race'|'practice'>(false),[prepOpen,setPrepOpen]=useState(false);
 useEffect(()=>{const k=takeHomeStart();if(k)setStarting(k);return onHomeStart(kind=>{takeHomeStart();setStarting(kind);});},[]);
 const ask=(text:string)=>{if(bike)navigation.navigate('Ask BAK',{mode:'ask',context:text,contextToken:randomUUID(),contextBikeId:bike.id});};
 // Quick ask on race day: sent straight away, no typing.
 const quick=(text:string)=>{if(bike)navigation.navigate('Ask BAK',{mode:'ask',prompt:text,promptToken:randomUUID()});};
 const openChat=(thread:string)=>navigation.navigate('Ask BAK',{thread,threadToken:randomUUID()});
 // Ending the day is one tap at the bottom of a long screen: ask first. The logs are already saved either way.
 const confirmEnd=(kind:'race'|'practice')=>{
  if(readActive())return Alert.alert('Ride safety is still on','Are you back? Turning it off tells nobody anything (and sends an all-clear if an alert went out).',[
   {text:'I’m back, turn it off',onPress:()=>{void endRide();confirmEndDay(kind);}},{text:'Keep it on',onPress:()=>confirmEndDay(kind)},{text:'Cancel',style:'cancel'}]);
  confirmEndDay(kind);
 };
 const confirmEndDay=(kind:'race'|'practice')=>{
  // Practice day: the time logged on track today can go straight onto the bike's engine hours (the ride log).
  const mins=kind==='practice'&&bike?trackMinutes(sessionsFor(readProgress<StoredPractice|null>(session.user.id,`practice-sessions:${bike.id}`,null),calendarToday())):0;
  const hours=Math.round(mins/6)/10;
  if(!bike||hours<0.1)return Alert.alert(kind==='race'?'End race day?':'End practice day?','Your logs stay saved.',[{text:'Cancel',style:'cancel'},{text:'End',style:'destructive',onPress:end}]);
  const now=bike.engine_hours!=null?Number(bike.engine_hours):null;
  Alert.alert('End practice day?',`You logged ${hours} h on track today. Add it to the engine hours${now!=null?` (${now} h → ${Math.round((now+hours)*10)/10} h)`:''}? Service reminders count from it.`,[
   {text:`End and add ${hours} h`,onPress:()=>{void api('/api/bike-hours','POST',{bike_id:bike.id,add_hours:hours}).then(()=>reload()).catch(e=>Alert.alert('Hours not added',e instanceof Error?e.message:'Try again from Garage.'));end();}},
   {text:'End without adding',onPress:end},{text:'Cancel',style:'cancel'}]);
 };
 useRaceWidget(session.user.id,bike,race);
 const [firstOpen,setFirstOpen]=useState(false);
 const [sharingShown,setSharingShown]=useState(false),[newsShown,setNewsShown]=useState(false);
 const first=bike?needsFirstSetup(bike):false;
 // Keyed so the track-day screen mounts fresh at the top, not wherever Home was scrolled before the day started.
 if(isToday&&bike&&race.kind==='practice')return <Page key="practice-day" title=""><RideSafetyBanner/><PracticeDayHome bike={bike} account={session.user.id} race={race} onEnd={()=>confirmEnd('practice')} onAsk={ask} onNext={setNext}/><AskBar onTalk={talkReady&&bike?()=>navigation.navigate('Ask BAK',{talkToken:randomUUID()}):undefined} onPress={()=>navigation.navigate('Ask BAK')} onSnap={()=>navigation.navigate('Ask BAK',{camera:randomUUID()})}/></Page>;
 if(isToday&&bike)return <Page key="race-day" title=""><RideSafetyBanner/><RaceDayHome bike={bike} account={session.user.id} track={race.track} race={race} onEnd={()=>confirmEnd('race')} onAsk={ask} onQuick={quick} onOpenChat={openChat} onNext={setNext}/><AskBar onTalk={talkReady&&bike?()=>navigation.navigate('Ask BAK',{talkToken:randomUUID()}):undefined} onPress={()=>navigation.navigate('Ask BAK')} onSnap={()=>navigation.navigate('Ask BAK',{camera:randomUUID()})}/></Page>;
 const blocks:Record<HomeBlock,React.ReactNode>={
  // "Something’s wrong?" is Ask BAK in diagnose mode, one small line under the bar rather than a tile of its own.
  ask:<AskBar onTalk={talkReady&&bike?()=>navigation.navigate('Ask BAK',{talkToken:randomUUID()}):undefined} onPress={()=>navigation.navigate('Ask BAK')} onSnap={bike?()=>navigation.navigate('Ask BAK',{camera:randomUUID()}):undefined} onTrouble={bike?()=>navigation.navigate('Ask BAK',{mode:'diagnose',troubleToken:randomUUID()}):undefined}/>,
  // A race is set: its countdown already carries the prep list, so the separate block steps aside.
  prep:bike&&!upcoming?<RacePrepBlock account={session.user.id} bike={bike} onOpen={()=>setPrepOpen(true)}/>:null,
  bike:(bike?<Card><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Eyebrow>YOUR BIKE</Eyebrow><Pressable accessibilityRole="button" hitSlop={8} onPress={()=>navigation.navigate('Garage')} style={{flexDirection:'row',alignItems:'center',gap:4}}><Text style={{color:colors.text,fontWeight:'700'}}>Garage</Text><Icon name="chevronRight" size={15} color={colors.accent} weight={2.2}/></Pressable></View><HomeBikeCover key={bike.id} bike={bike}/><Text style={{color:colors.text,fontSize:20,fontWeight:'800'}}>{bike.model_year} {bike.manufacturer} {bike.model}</Text><Copy>{bike.engine_hours!=null?`${bike.engine_hours} hours`:'Hours not set'}</Copy>{bikes.length>1&&<SwitchBike/>}<BikeReadiness bike={bike} onEdit={open=>navigation.navigate('Garage',{open,token:randomUUID()})}/>
   {/* A bike BAK has never set up gets the 60-second starting setup here; after that it lives in Garage › Settings. */}
   {first&&<LinkAction title="Starting setup in 60 seconds" onPress={()=>setFirstOpen(true)}/>}
   <LinkAction title="Ask BAK about this build" onPress={()=>ask(`About my ${bike.model_year} ${bike.manufacturer} ${bike.model} as it’s built now: `)}/></Card>
   :!bikesLoaded?<Card>{bikesError?<><Eyebrow>YOUR BIKE</Eyebrow><Notice text={bikesError}/><Button secondary title="Retry Garage connection" onPress={()=>void reload().catch(()=>{})}/></>:<View style={{paddingVertical:28,alignItems:'center'}}><ActivityIndicator color={colors.accent}/></View>}</Card>:<StartHereCover onAdd={()=>navigation.navigate('Garage')}/>),
  next:bike?<UpNextBlock bike={bike} onService={()=>navigation.navigate('Maintenance')} onEvents={()=>navigation.navigate('Events')} onSetup={()=>navigation.navigate('Setup')}/>:null,
  coaching:bike?<CoachingBlock bike={bike} onOpen={()=>navigation.navigate('Garage',{open:'coaching',token:randomUUID()})} onCoach={()=>navigation.navigate('Ask BAK',{clip:randomUUID()})}/>:null,
 };
 const more:[string,()=>void][]=[['Parts',()=>{openPartsTab('find');navigation.navigate('Specs');}],['Setup log',()=>navigation.navigate('Setup')],['Workshop',()=>navigation.navigate('Workshop')],['Where to Ride',()=>navigation.navigate('Ride')],['Service log',()=>navigation.navigate('Maintenance')],['Know-how',()=>navigation.navigate('Learn')],['Messages',()=>navigation.navigate('Messages')]];
 return <Page title=""><RideSafetyBanner/><View style={{gap:10,paddingTop:6}}><Text style={{color:colors.text,...DISPLAY,fontSize:27,lineHeight:35,letterSpacing:0}}>Know what works.{'\n'}<Text style={{color:'#7a8291'}}>Before your next ride.</Text></Text><Copy>Tell BAK what the bike is doing, the way you’d tell your buddy.</Copy></View>
 {/* Update news is for riders who already use the app; a brand-new rider sees Add your bike first. */}
 {/* One notice at a time: the bike question first, then what's new, then the tour offer. */}
 {bike&&<SharingNoticeCard onShown={setSharingShown} onChanged={()=>{void reload().catch(()=>{});}}/>}
 {bike&&!sharingShown&&<WhatsNewCard account={session.user.id} onShown={setNewsShown}/>}
 {bike&&!first&&!sharingShown&&!newsShown&&<TourOffer account={session.user.id}/>}
 {/* What is still missing from the rider's profile and bike, one tap from the place that fills it in. */}
 {bike&&<FinishSetupCard account={session.user.id} bike={bike} onGo={id=>{if(id==='profile'||id==='avatar')navigation.navigate('Account');else if(id==='post')navigation.navigate('Community');else if(id==='rider')navigation.navigate('Garage',{open:'rider',token:randomUUID()});else navigation.navigate('Garage',{open:'photos',token:randomUUID()});}}/>}
 {upcoming&&bike&&<RaceCountdown account={session.user.id} bike={bike} race={race} onPrep={()=>setPrepOpen(true)} onEnd={end} onOpenChat={openChat}/>}
 {layout.filter(b=>b.on).map(b=><React.Fragment key={b.id}>{blocks[b.id]}</React.Fragment>)}
 <View style={{flexDirection:'row',justifyContent:'space-between',paddingTop:4}}>
  {bike?<View style={{flexDirection:'row',alignItems:'center',gap:18}}>
   <Pressable accessibilityRole="button" onPress={()=>setStarting('race')} hitSlop={6} style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name="flag" size={17} color={colors.accent}/><Text style={{color:colors.text,fontSize:15,fontWeight:'700'}}>{upcoming?'Change race':'Race day'}</Text></Pressable>
   {!upcoming&&<Pressable accessibilityRole="button" onPress={()=>setStarting('practice')} hitSlop={6} style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name="clock" size={17} color={colors.accent}/><Text style={{color:colors.text,fontSize:15,fontWeight:'700'}}>Practice day</Text></Pressable>}
  </View>:<View/>}
  <Pressable accessibilityRole="button" onPress={()=>setEditing(true)} hitSlop={6}><Text style={{color:colors.muted,fontSize:15}}>Edit Home</Text></Pressable>
 </View>
 {/* New messages show as a count on the header's Messages button; the inbox is also in the More row. */}
 {/* Wrapping chips, no separators: a second line never starts or ends with a stray dot. */}
 <View style={{gap:8,paddingTop:2}}>
  <Eyebrow>MORE</Eyebrow>
  <View accessibilityRole="list" style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:8,rowGap:8}}>
   {more.map(([label,go])=><Pressable key={label} accessibilityRole="link" accessibilityLabel={label} hitSlop={4} onPress={go} style={({pressed})=>({paddingVertical:7,paddingHorizontal:13,borderRadius:16,borderWidth:1,borderColor:'#2e343f',backgroundColor:'#101319',opacity:pressed?0.55:1})}><Text style={{color:colors.text,fontSize:14,fontWeight:'600'}}>{label}</Text></Pressable>)}
  </View>
 </View>
 {bike&&<RacePrepSheet visible={prepOpen} onClose={()=>setPrepOpen(false)} account={session.user.id} bike={bike} startPhase={upcoming?phaseForDaysOut(daysToGo(race.day)):'week'}/>}
 <HomeEditor visible={editing} layout={layout} onChange={save} onReset={reset} onClose={()=>setEditing(false)}/>
 <WelcomeGate toGarage={()=>navigation.navigate('Garage')} toAsk={q=>navigation.navigate('Ask BAK',{mode:'ask',prompt:q,promptToken:randomUUID()})}/>
 {bike&&<FirstSetupSheet visible={firstOpen} bike={bike} onClose={()=>setFirstOpen(false)} onSaved={()=>{void reload().catch(()=>{});}} onAsk={q=>navigation.navigate('Ask BAK',{mode:'setup',prompt:q,promptToken:randomUUID()})}/>}
 {bike&&<RaceDayStart visible={!!starting} initialKind={starting||'race'} bike={bike} bikes={bikes} onSwitch={select} onClose={()=>setStarting(false)} onStart={(t,d,w,k)=>{start(t,d,w,k);setStarting(false);}}/>}
 </Page>}
type Coverage={specs:number};
function BikeReadiness({bike,onEdit}:{bike:Bike;onEdit?:(open:'edit'|'build')=>void}){const[coverage,setCoverage]=useState<Coverage|null>(null);const progress=buildProgress(bike);useEffect(()=>{let live=true;setCoverage(null);api<Coverage>(`/api/coverage?bike_id=${bike.id}`).then(r=>{if(live)setCoverage(r);}).catch(()=>{});return()=>{live=false;};},[bike.id,bike.updated_at]);
 const c=bike.configuration??{},has=(keys:string[])=>keys.some(k=>c[k]!==null&&c[k]!==undefined&&String(c[k]).trim()!=='');
 const steps=[{label:'Rider',done:has(['geared_weight_lb','geared_weight_kg'])&&has(['skill_level'])},{label:'Clickers & sag',done:has(['fork_compression','fork_rebound','shock_compression','shock_rebound','rider_sag_mm'])},{label:'Build sheet',done:systemsRecorded(c)>=Math.ceil(partSystems.length/2)}];
 // No inventory numbers here: the only coverage word a rider sees is a quiet note when exact specs for the bike are still thin.
 return <View style={{gap:10}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{steps.map(x=><Chip key={x.label} label={x.label} done={x.done}/>)}</View>{onEdit&&steps.some(x=>!x.done)&&<LinkAction title="Finish setup · about 2 minutes" onPress={()=>onEdit(steps[0].done&&steps[1].done?'build':'edit')}/>}{coverage&&coverage.specs===0&&<Text style={{color:'#adb5c1',fontSize:13}}>Exact specs for this bike are still being added.</Text>}</View>;}
/** Section tabs under the bike picker. Runs edge to edge so all five fit at the default text size on a standard phone;
 *  on a narrower phone or larger text it scrolls, with a fade on the edge that still has tabs so nothing looks cut off. */
function TabStrip<T extends string>({tabs,value,onChange}:{tabs:readonly (readonly [T,string])[];value:T;onChange:(k:T)=>void}){
 const [fade,setFade]=useState({left:false,right:false}),widths=useRef({view:0,content:0}),ref=useRef<ScrollView>(null);
 // On a 375 pt phone the five Garage tabs ran a few points past the edge and the last one faded out: tighter type and gaps there, so every tab is readable without scrolling.
 // 402 pt phones (iPhone 17 Pro) and most Androids clipped the last tab too, so the tighter setting covers them.
 const narrow=useWindowDimensions().width<430;
 const update=(x:number)=>{const {view,content}=widths.current;setFade({left:x>4,right:content-view-x>4});};
 return <View style={{marginHorizontal:-20}}>
  <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onLayout={e=>{widths.current.view=e.nativeEvent.layout.width;update(0);}} onContentSizeChange={w=>{widths.current.content=w;update(0);}} onScroll={e=>update(e.nativeEvent.contentOffset.x)} style={{flexGrow:0,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#262b34'}} contentContainerStyle={{gap:narrow?11:14,paddingHorizontal:20}}>
   {tabs.map(([k,label])=>{const on=value===k;return <Pressable key={k} haptic="select" accessibilityRole="tab" accessibilityState={{selected:on}} onPress={()=>onChange(k)} style={{paddingVertical:10,borderBottomWidth:2,borderBottomColor:on?colors.accent:'transparent',marginBottom:-StyleSheet.hairlineWidth}}><Text style={{color:on?colors.text:'#adb5c1',fontSize:narrow?11:11.5,...LABEL}}>{label}</Text></Pressable>;})}
  </ScrollView>
  {fade.right&&<View pointerEvents="none" style={{position:'absolute',right:0,top:0,bottom:0,width:36}}><Svg width="100%" height="100%"><Defs><LinearGradient id="tabStripR" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={colors.bg} stopOpacity="0"/><Stop offset="1" stopColor={colors.bg} stopOpacity="1"/></LinearGradient></Defs><Rect x="0" y="0" width="100%" height="100%" fill="url(#tabStripR)"/></Svg></View>}
  {fade.left&&<View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:36}}><Svg width="100%" height="100%"><Defs><LinearGradient id="tabStripL" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={colors.bg} stopOpacity="1"/><Stop offset="1" stopColor={colors.bg} stopOpacity="0"/></LinearGradient></Defs><Rect x="0" y="0" width="100%" height="100%" fill="url(#tabStripL)"/></Svg></View>}
 </View>;
}
/** One stable header title component, so the navigator never remounts the wordmark between renders. */
const HeaderBrand=()=><Brand compact/>;
/** Right side of every header: Messages (with a count when something is new), then Account. Each hides on its own screen. */
// The menu behind the three lines at the top right. The bottom bar holds the main pages; the menu lists every feature
// so nothing a rider is paying for has to be discovered by accident. Type and spacing carry it, not a tile of icons.
type MenuItem={title:string;summary:string;go:(open:(to:string)=>void,show:(sheet:'safety')=>void)=>void};
const MENU:{label:string;items:MenuItem[]}[]=[
 {label:'Your bike',items:[
  {title:'Parts',summary:'Find parts, specs, diagrams, your list',go:open=>{openPartsTab('find');open('Specs');}},
  {title:'Workshop',summary:'Guided jobs, step by step, hands-free',go:open=>open('Workshop')},
  {title:'Setup log',summary:'What you changed and how it felt',go:open=>open('Setup')},
  {title:'Service log',summary:'What is due and what is done',go:open=>open('Maintenance')}]},
 {label:'Riding',items:[
  {title:'Where to Ride',summary:'Tracks and riding areas near you',go:open=>open('Ride')},
  {title:'Ride safety',summary:'Back-by timer and a live link for home',go:(_o,show)=>show('safety')},
  {title:'Race day',summary:'Prep list, motos, changes between them',go:open=>{open('Home');/* the day sheet can only open once the menu sheet has finished closing: iOS drops a sheet presented during another's dismissal */setTimeout(()=>requestHomeStart('race'),450);}},
  {title:'Practice day',summary:'Plan a ride day and log each session',go:open=>{open('Home');/* the day sheet can only open once the menu sheet has finished closing: iOS drops a sheet presented during another's dismissal */setTimeout(()=>requestHomeStart('practice'),450);}}]},
 {label:'More',items:[
  {title:'Know-how',summary:'Short guides on setup and riding',go:open=>open('Learn')},
  {title:'Messages',summary:'Private messages with other riders',go:open=>open('Messages')},
  {title:'Invite a friend',summary:'Free questions and free months',go:open=>{open('Account');/* after the menu sheet has closed, so the invite sheet can open */setTimeout(()=>requestAccountPage('invite'),450);}}]},
];
function HeaderRight({screen,open}:{screen:string;open:(to:string)=>void}){
 const{unread,session}=useContext(Ctx),[menu,setMenu]=useState(false),[safety,setSafety]=useState(false),insets=useSafeAreaInsets();
 const name=readProgress<string>(session.user.id,'rider-name','')||readProgress<string>(DEVICE,'apple-name','').trim().split(/\s+/)[0]||'';
 const initials=(name||session.user.email||'?').replace(/[^A-Za-z ]/g,' ').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?';
 const pick=(it:MenuItem)=>{setMenu(false);it.go(open,()=>setTimeout(()=>setSafety(true),350));};
 // The rider's profile photo for the account circle. The link is short-lived, so it is fetched once up front and again each time the menu opens.
 const [photo,setPhoto]=useState(''),[photoFailed,setPhotoFailed]=useState(false);
 useEffect(()=>{if(!menu&&photo)return;let live=true;api<{avatar_url?:string}|null>('/api/profile').then(p=>{if(live){setPhoto(p?.avatar_url||'');setPhotoFailed(false);}}).catch(()=>{});return()=>{live=false;};},[menu]);
 return <View style={{flexDirection:'row',alignItems:'center'}}>{screen!=='Messages'&&<HeaderMessages unread={unread} onPress={()=>open('Messages')}/>}<HeaderButton label="Menu" onPress={()=>setMenu(true)}/>
  <PageSheet visible={menu} animationType="slide" onRequestClose={()=>setMenu(false)}>
   <View style={{flex:1,backgroundColor:colors.bg,paddingTop:18}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:22,paddingBottom:8}}>
     <View style={{gap:7}}><Text accessibilityRole="header" style={{color:colors.text,fontSize:22.5,...DISPLAY,letterSpacing:0}}>Menu</Text><View style={{flexDirection:'row',gap:4}}><MetalMark width={26}/><MetalMark width={8} dim/></View></View>
     <Pressable accessibilityRole="button" onPress={()=>setMenu(false)} hitSlop={10}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>Close</Text></Pressable>
    </View>
    <ScrollView contentContainerStyle={{paddingHorizontal:22,paddingTop:10,paddingBottom:insets.bottom+28,gap:22}}>
     <Pressable haptic="tap" accessibilityRole="button" accessibilityLabel="Account and settings" onPress={()=>{setMenu(false);open('Account');}} style={({pressed})=>[{flexDirection:'row',alignItems:'center',gap:15,paddingVertical:18,paddingHorizontal:18,borderRadius:20},raisedLift,pressed&&{transform:[{translateY:1}]}]}>
      {({pressed})=><><RaisedFace radius={20} pressed={pressed}/>
      <View style={[{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center'},raisedLift,{shadowRadius:6,shadowOffset:{width:0,height:3}}]}><RaisedFace radius={26}/>{photo&&!photoFailed?<Image source={{uri:photo}} onError={()=>setPhotoFailed(true)} accessibilityIgnoresInvertColors style={{width:48,height:48,borderRadius:24,backgroundColor:'#14171d'}}/>:<Text style={{color:'#e6e9ee',fontSize:17,fontWeight:'800',letterSpacing:0.8}}>{initials}</Text>}</View>
      <View style={{flex:1,gap:3}}><Text numberOfLines={1} style={{color:colors.text,fontSize:18,fontWeight:'700'}}>{name||'Your account'}</Text><Text style={{color:'#aab1bd',fontSize:13.5}}>Account, plan and settings</Text></View>
      <Icon name="chevronRight" size={18} color="#9aa2ae"/></>}
     </Pressable>
     {MENU.map(group=><View key={group.label} style={{gap:9}}>
      <Text accessibilityRole="header" style={{color:'#8b93a0',fontSize:12.5,...LABEL,letterSpacing:0.6,paddingLeft:4}}>{group.label}</Text>
      <Raised radius={18}><View style={{paddingHorizontal:16}}>
      {group.items.map((it,i)=><Pressable key={it.title} haptic="tap" accessibilityRole="button" accessibilityLabel={`${it.title}. ${it.summary}`} onPress={()=>pick(it)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13,borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.09)',opacity:pressed?0.55:1})}>
       <View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:16.5,fontWeight:'600'}}>{it.title}</Text><Text numberOfLines={1} style={{color:'#9aa2ae',fontSize:13}}>{it.summary}</Text></View>
       <Icon name="chevronRight" size={16} color="#8f97a4"/>
      </Pressable>)}
      </View></Raised>
     </View>)}
    </ScrollView>
   </View>
  </PageSheet>
  <PageSheet visible={safety} animationType="slide" onRequestClose={()=>setSafety(false)}>
   <View style={{flex:1,backgroundColor:colors.bg,paddingTop:18}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:22,paddingBottom:8}}>
     <View style={{gap:7}}><Text accessibilityRole="header" style={{color:colors.text,fontSize:22.5,...DISPLAY,letterSpacing:0}}>Ride safety</Text><View style={{flexDirection:'row',gap:4}}><MetalMark width={26}/><MetalMark width={8} dim/></View></View>
     <Pressable accessibilityRole="button" onPress={()=>setSafety(false)} hitSlop={10}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>Close</Text></Pressable>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:22,paddingTop:10,paddingBottom:insets.bottom+28,gap:18}}>
     {/* The panel is the whole flow: contacts first if there are none, then the back-by time. Nothing is repeated around it. */}
     <RideSafetyPanel/>
    </ScrollView>
   </View>
  </PageSheet>
 </View>;
}
function Garage({navigation,route}:BottomTabScreenProps<Tabs,'Garage'>){const [formOpen,setFormOpen]=useState(false),[formMode,setFormMode]=useState<'bike'|'settings'>('bike');const [moreOpen,setMoreOpen]=useState<Record<string,boolean>>({});const c=useContext(Ctx),[savedDraft]=useState(()=>readProgress<{editing:string|null;custom?:boolean;make:string;model:string;year:string;variant:string;region:string;name:string;hours:string;config:Record<string,unknown>;base?:{at:string;config:Record<string,unknown>}}|null>(c.session.user.id,'garage-draft',null)),[custom,setCustom]=useState(savedDraft?.custom??false),[editing,setEditing]=useState<string|null>(savedDraft?.editing??null),[make,setMake]=useState(savedDraft?.make??''),[model,setModel]=useState(savedDraft?.model??''),[year,setYear]=useState(savedDraft?.year??''),[variant,setVariant]=useState(savedDraft?.variant??'standard'),[region,setRegion]=useState(savedDraft?.region??'US'),[name,setName]=useState(savedDraft?.name??''),[hours,setHours]=useState(savedDraft?.hours??''),[config,setConfig]=useState<Record<string,unknown>>(savedDraft?.config??{}),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);const fields=['engine','intake','exhaust','ecu','drivetrain','suspension','tires','rider'];const base=useRef<{at:string;config:Record<string,unknown>}>(savedDraft?.base??{at:'',config:savedDraft?.config??{}});
 /* The bike can change elsewhere while this form is open (a save from Ask BAK, the build sheet, the website): keep what the rider has edited here, take the rest from the saved bike. */
 useEffect(()=>{if(!editing)return;const sb=c.bikes.find(x=>x.id===editing);if(!sb||!sb.updated_at||sb.updated_at===base.current.at)return;const server=sb.configuration??{};setConfig(old=>mergeGarageDraft(old,base.current.config,server));base.current={at:sb.updated_at,config:server};},[c.bikes,editing]);const alive=useAlive(),mutating=useRef(false);useEffect(()=>{try{writeProgress(c.session.user.id,'garage-draft',{editing,custom,make,model,year,variant,region,name,hours,config,base:base.current});}catch{setNotice('This device could not save the Garage draft.');}},[editing,custom,make,model,year,variant,region,name,hours,config,c.session.user.id]);function load(b?:Bike,force=false){if(mutating.current&&!force)return;base.current={at:b?.updated_at??'',config:b?.configuration??{}};setEditing(b?.id??null);setCustom(Boolean(b&&(!models[b.manufacturer]?.includes(b.model)||!garageModelYears(b.manufacturer,b.model).includes(b.model_year))));setMake(b?.manufacturer??'');setModel(b?.model??'');setYear(b?String(b.model_year):'');setVariant(b?.variant??'standard');setRegion(b?.region??'US');setName(b?.nickname??'');setHours(b?.engine_hours?.toString()??'');setConfig(b?.configuration??{});}async function save(){if(mutating.current)return;mutating.current=true;setBusy(true);try{if(!custom&&!make.trim())throw new Error('Choose your bike first: tap Bike at the top of this form.');if(!make.trim()||!model.trim()||!/^\d{4}$/.test(year)||Number(year)<1970||Number(year)>2027)throw new Error('Enter the manufacturer, exact off-road model and a year from 1970 to 2027.');const body={manufacturer:make.trim(),model:model.trim(),model_year:Number(year),variant,region,nickname:name,engine_hours:num(hours),configuration:{...config,...(custom?{identity_source:'rider_declared',vehicle_use:config.vehicle_use??'motocross'}:{})}};let submission:Record<string,unknown>=body;if(!editing){const attempt=createAttempt(readProgress(c.session.user.id,'bike-create',null),body,randomUUID);writeProgress(c.session.user.id,'bike-create',attempt);submission={...body,create_id:attempt.id};}const r=await api<Bike>(editing?`/api/bikes?id=${editing}`:'/api/bikes',editing?'PATCH':'POST',submission);if(!alive.current)return;load(r,true);c.select(r.id);setFormOpen(false);try{writeProgress(DEVICE,'pending-bike',null);}catch{}try{writeProgress(c.session.user.id,'bike-create',null);}catch{}success();try{await c.reload();if(alive.current)setNotice('Motorcycle saved.');}catch{if(alive.current)setNotice('Motorcycle saved. Retry the Garage connection to refresh your bike list.');}}catch(e){if(e instanceof ApiError&&e.status===SECOND_BIKE_STATUS&&!editing){setFormOpen(false);secondBikePrompt();}else setNotice(errorText(e));}finally{mutating.current=false;if(alive.current)setBusy(false);}}async function remove(id:string){if(mutating.current||!alive.current)return;mutating.current=true;setBusy(true);try{await api(`/api/bikes?id=${id}`,'DELETE');if(!alive.current)return;await c.reload();if(alive.current)load(undefined,true);}catch(e){if(alive.current)setNotice(errorText(e));}finally{mutating.current=false;if(alive.current)setBusy(false);}}const show=formOpen||(c.bikesLoaded&&!c.bikes.length);
 /* Tab screens stay mounted, so a form left open (Add another bike, then off to Chat) used to be what the Garage tab showed on
  the next visit, in front of the rider's own bikes. The tab opens on the active bike's overview whenever there are bikes:
  leaving the tab closes the form. What was typed is kept as the draft and comes back when the same form is opened again. */
 const bikeCount=useRef(c.bikes.length);bikeCount.current=c.bikes.length;
 useFocusEffect(useCallback(()=>()=>{if(bikeCount.current)setFormOpen(false);},[]));
 const pendingAdd=!editing&&!!(make||model||year||hours||name||Object.keys(config).length);
 // One bike on the free plan (shared/plans.ts): a free rider with a bike is shown the plans instead of a form the server would
 // turn down. If the plan cannot be read (no signal), the form opens and the server decides on save.
 const secondBikePrompt=()=>Alert.alert(SECOND_BIKE_TITLE,SECOND_BIKE_MESSAGE,[{text:'Not now',style:'cancel'},{text:'See plans',onPress:()=>navigation.navigate('Pro')}]);
 function openAdd(){const open=()=>{if(!pendingAdd)load();setFormMode('bike');setFormOpen(true);};
  if(c.bikes.length<FREE_BIKES){open();return;}
  api<UsageView>('/api/usage').then(u=>{if(!alive.current)return;if(canAddBike(u.tier,c.bikes.length))open();else secondBikePrompt();}).catch(()=>{if(alive.current)open();});}
 function openEdit(b:Bike,mode:'bike'|'settings'){if(editing!==b.id)load(b);setFormMode(mode);setFormOpen(true);}
 const garageScroll=useRef<ScrollView>(null);// Opening the form starts at its top; closing it (Save, Cancel) lands on the bike, not mid-way down where the form's button was.
 useEffect(()=>{garageScroll.current?.scrollTo({y:0,animated:false});},[formOpen,editing]);const[freshOpen,setFreshOpen]=useState(false);const[wheel,setWheel]=useState(false);const[gtab,setGtab]=useState<'overview'|'build'|'photos'|'coaching'|'notes'>('overview');
 // The bike the rider checked before signing up starts their Garage: the add form opens on it, ready to save.
 useEffect(()=>{if(!c.bikesLoaded||c.bikes.length||editing||make)return;const p=readProgress<PendingBike|null>(DEVICE,'pending-bike',null);if(!p)return;const y=Number(p.year);if(!models[p.make]?.includes(p.model)||!garageModelYears(p.make,p.model).includes(y))return;setCustom(false);setMake(p.make);setModel(p.model);setYear(p.year);setNotice(`Your ${p.year} ${p.make} ${p.model} is ready to add. Fill in anything you know, or just tap Save.`);},[c.bikesLoaded,c.bikes.length]);
 // "Finish setup" on Home opens the part that is missing: the build sheet, or the details form.
 useEffect(()=>{const p=route.params;if(!p?.token||usedLinkTokens.has(p.token)||!c.bike)return;usedLinkTokens.add(p.token);if(p.open==='build'||p.open==='notes'||p.open==='coaching'||p.open==='photos')setGtab(p.open);else if(p.open==='rider')openEdit(c.bike,'bike');else openEdit(c.bike,'settings');},[route.params?.token,c.bike?.id]);const garagePhotos=useBikePhotos(c.bike?.id);const [raceNo,setRaceNo]=useState('');useFocusEffect(useCallback(()=>{api<{race_number?:string}|null>('/api/profile').then(p=>setRaceNo(p?.race_number??'')).catch(()=>{});},[]));useEffect(()=>{if(notice!=='Motorcycle saved.')return;const t=setTimeout(()=>setNotice(n=>n==='Motorcycle saved.'?'':n),4000);return()=>clearTimeout(t);},[notice]);useFocusEffect(useCallback(()=>{c.setThemeMake(formOpen&&!editing?(make||null):undefined);return()=>c.setThemeMake(undefined);},[formOpen,editing,make]));
 const groupNotes:Record<string,string>={'You':'Sets spring and clicker direction','Clickers & sag':'Where your settings are now. Blank means stock.','Gearing, tires & map':'Optional'};
 const field=(f:{key:string;label:string;numeric?:boolean;unit?:string;placeholder?:string;options?:string[];multi?:boolean})=>f.multi&&f.options?<MultiPick key={f.key} label={f.label} options={f.key==='other_disciplines'&&config.discipline?f.options.filter(o=>o!==config.discipline):f.options} value={multiValues(config[f.key])} disabled={busy} onChange={list=>setConfig({...config,[f.key]:list.length?multiString(list):null})}/>:f.options?<Select key={f.key} disabled={busy} label={f.label} value={config[f.key]==null?'':String(config[f.key])} options={[{value:'',label:'—'},...f.options.map(o=>({value:o,label:o})),...(config[f.key]&&!f.options.includes(String(config[f.key]))?[{value:String(config[f.key]),label:String(config[f.key])}]:[])]} onChange={v=>setConfig({...config,[f.key]:v||null})}/>:<Field editable={!busy} key={f.key} label={f.unit?`${f.label} (${f.unit})`:f.label} placeholder={f.key==='fork_spring_rate'&&!['KTM','Husqvarna','GasGas'].includes(make)?'Stock, or the rate, e.g. 4.9 N/mm':f.placeholder} keyboardType={f.numeric?'decimal-pad':'default'} value={config[f.key]==null?'':String(config[f.key])} onChangeText={v=>setConfig({...config,[f.key]:v.trim()?(f.numeric&&Number.isFinite(Number(v))?Number(v):v):null})}/>;
 const fieldWithHint=(f:{key:string;label:string;hint?:string;numeric?:boolean;unit?:string;placeholder?:string;options?:string[];multi?:boolean})=>f.hint&&!f.options?<View key={f.key} style={{gap:2}}>{field(f)}<Text style={{color:'#8b93a0',fontSize:12.5,marginTop:-4}}>{f.hint}</Text></View>:field(f);
 return <Page title="Garage" scrollRef={garageScroll}><Notice text={notice}/>
 {!c.bikesLoaded&&!c.bikes.length&&!formOpen&&<View style={{paddingVertical:40,alignItems:'center'}}><ActivityIndicator color={colors.accent}/></View>}
 {!show&&c.bike&&(()=>{const b=c.bike;const others=c.bikes.length>1;return <>
  <View style={{gap:14}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'}}>
    <Select inline disabled={busy} label="Your bikes" value={b.id} options={[...c.bikes.map(x=>({value:x.id,label:x.nickname||`${x.model_year} ${x.manufacturer} ${x.model}`})),{value:'__add',label:'+ Add a bike'}]} onChange={v=>{if(v==='__add')openAdd();else{c.select(v);setGtab('overview');}}}/>
    {others&&<Text style={{color:'#9aa2ae',fontSize:12.5}}>{c.bikes.length} bikes</Text>}
   </View>
   <TabStrip tabs={[['overview','Overview'],['build','Build sheet'],['photos','Photos'],['coaching','Coaching'],['notes','Notes']]} value={gtab} onChange={k=>{setGtab(k);if(k==='overview')void garagePhotos.load();}}/>
  </View>
  {gtab==='overview'&&<>
   <BikeCover key={'cover-'+b.id} bike={b} photos={garagePhotos.photos} onAdded={added=>garagePhotos.setPhotos(old=>[...added,...(old??[])])}/>
   <View style={{gap:6}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Eyebrow>ACTIVE BIKE</Eyebrow></View>
    <View style={{flexDirection:'row',alignItems:'center',gap:10}}>{!!raceNo&&<RacePlate number={raceNo} size={0.85}/>}<Text style={{flexShrink:1,color:colors.text,fontSize:19,...DISPLAY,letterSpacing:0}}>{b.nickname||`${b.model_year} ${b.manufacturer} ${b.model}`}</Text></View>
    <Copy>{b.engine_hours!=null?`${b.engine_hours} hours`:'Hours not set'}{b.nickname?` · ${b.model_year} ${b.manufacturer} ${b.model}`:''}</Copy>
   </View>
   <BikeReadiness bike={b} onEdit={open=>{if(open==='build')setGtab('build');else openEdit(b,'bike');}}/>
   <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Button disabled={busy} title="Ask BAK" onPress={()=>navigation.navigate('Ask BAK')}/></View><View style={{flex:1}}><Button secondary disabled={busy} title="Setup" onPress={()=>openEdit(b,'settings')}/></View></View><LinkAction title="Edit bike details" onPress={()=>openEdit(b,'bike')}/>
   <TileGrid>
    <Tile icon="shock" title="Build sheet" detail="What’s stock and what’s changed" onPress={()=>setGtab('build')}/>
    <Tile icon="camera" title={garagePhotos.photos?.length?'Photos':'Add photos of your bike'} detail={b.show_on_profile?'On your profile':garagePhotos.photos?.length?'Only you see these':'Before and after, how parts are fitted'} right={garagePhotos.photos?.length?String(garagePhotos.photos.length):undefined} trailing={garagePhotos.photos?.length?'chevron':'plus'} onPress={()=>setGtab('photos')}/>
    <Tile icon="oil" title="Service log" detail="Oil, filters, top ends" onPress={()=>navigation.navigate('Maintenance')}/>
    <Tile icon="plus" title="Add another bike" onPress={openAdd}/>
   </TileGrid>
   <SharingCard key={'sharing-'+b.id} bike={b} onPhotos={()=>setGtab('photos')} onChanged={()=>{void c.reload();}}/>
  </>}
  {gtab==='build'&&<BuildSheet raceNumber={raceNo} bike={b} onSaved={()=>{void c.reload();}} onAsk={text=>navigation.navigate('Ask BAK',{mode:'ask',context:text,contextToken:randomUUID(),contextBikeId:b.id})}/>}
  {gtab==='photos'&&<BikePhotos key={'photos-'+b.id} bike={b} onSharingChanged={()=>{void c.reload();}}/>}
  {gtab==='notes'&&<NotesList key={'notes-'+b.id} bike={b} onAsk={text=>navigation.navigate('Ask BAK',{mode:'ask',context:text,contextToken:randomUUID(),contextBikeId:b.id})}/>}
  {gtab==='coaching'&&<CoachingList key={'coaching-'+b.id} bike={b} onCoach={()=>navigation.navigate('Ask BAK',{clip:randomUUID()})}/>}
 </>;})()}
 {show&&(()=>{const settingsMode=formMode==='settings'&&!!editing;return <>
  {/* The forms are long: Back at the top as well as Cancel at the bottom. */}
  {c.bikes.length>0&&<BackLink title="Garage" onPress={()=>{load(undefined,true);setFormOpen(false);}}/>}
  {settingsMode?<Card><Text style={{color:colors.text,fontSize:20,fontWeight:'800'}}>Setup</Text><Copy>You, your clickers and your gearing. Fill in what you know; blank is fine. Parts go on the build sheet.</Copy>
   {/* BAK's starting setup, again, from the details below: the Home card only offers it until the bike has had one. */}
   {(()=>{const sb=c.bikes.find(x=>x.id===editing);return sb?<LinkAction title={needsFirstSetup(sb)?'Starting setup in 60 seconds':'Fresh starting setup'} onPress={()=>setFreshOpen(true)}/>:null;})()}</Card>:<Card><Text style={{color:colors.text,fontSize:20,fontWeight:'800'}}>{editing?'Your bike':'Add your bike'}</Text><Copy>{editing?'Which bike this is. Your setup and parts are in the Garage.':'Pick make, model and year. That’s it: BAK loads its stock setup, specs and service schedule. Settings and parts can come later.'}</Copy>
   {custom?<><Field editable={!busy} label="Make" value={make} onChangeText={setMake}/><Field editable={!busy} label="Model" value={model} onChangeText={setModel}/><Field editable={!busy} label="Year" keyboardType="number-pad" value={year} maxLength={4} onChangeText={setYear}/><Select disabled={busy} label="Type" value={typeof config.vehicle_use==='string'?config.vehicle_use:'motocross'} options={[{value:'motocross',label:'Motocross'},{value:'cross-country',label:'Cross-country'},{value:'enduro',label:'Enduro'}]} onChange={v=>setConfig({...config,vehicle_use:v})}/></>:<><Pressable accessibilityRole="button" accessibilityLabel={make?`Bike: ${year} ${make} ${model}. Tap to change`:'Choose your bike'} disabled={busy} onPress={()=>setWheel(true)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.line,opacity:pressed||busy?0.6:1})}><View style={{flex:1,gap:3}}><Text style={{color:'#adb5c1',fontSize:12.5,fontWeight:'600'}}>Bike</Text><Text style={{color:make?colors.text:colors.accent,fontSize:18,fontWeight:'700'}}>{make?`${year} ${make} ${model}`:'Choose your bike'}</Text></View><Icon name="expand" size={18} color="#adb5c1"/></Pressable><BikeWheel visible={wheel} makes={sortBikeNames(Object.keys(models))} modelsFor={m=>models[m]??[]} yearsFor={garageModelYears} initial={{make,model,year}} onClose={()=>setWheel(false)} footer={{label:'My bike isn’t listed',onPress:()=>{setWheel(false);setCustom(true);setMake('');setModel('');}}} onDone={b=>{setWheel(false);setCustom(false);setMake(b.make);setModel(b.model);setYear(b.year);}}/></>}
   {/* Adding a bike is one pick; hours and VIN can wait (they sit under More details until the bike exists). */}
   {editing&&<Field editable={!busy} label="Hours on the bike" placeholder="Unknown" keyboardType="decimal-pad" value={hours} onChangeText={setHours}/>}
   {editing&&<VinField disabled={busy} value={typeof config.vin==='string'?config.vin:''} onChange={v=>setConfig({...config,vin:v})} bike={{manufacturer:make,model_year:Number(year)}}/>}
   <Pressable accessibilityRole="button" onPress={()=>setMoreOpen({...moreOpen,_bike:!moreOpen._bike})}><Text style={{color:colors.text,fontWeight:'700'}}>{moreOpen._bike?'Hide details':editing?'More details':'Hours, VIN and more (optional)'}</Text></Pressable>
   {moreOpen._bike&&<>{!editing&&<><Field editable={!busy} label="Hours on the bike" placeholder="Unknown" keyboardType="decimal-pad" value={hours} onChangeText={setHours}/><VinField disabled={busy} value={typeof config.vin==='string'?config.vin:''} onChange={v=>setConfig({...config,vin:v})} bike={{manufacturer:make,model_year:Number(year)}}/></>}<Field editable={!busy} label="Nickname" placeholder="Race bike" value={name} onChangeText={setName}/><EditionPick label="Edition" value={variant} options={BIKE_EDITIONS} disabled={busy} onChange={setVariant}/><EditionPick label="Market" value={region} options={BIKE_MARKETS} disabled={busy} onChange={setRegion}/><Pressable accessibilityRole="button" onPress={()=>{if(custom){setCustom(false);setMake('KTM');setModel(models.KTM[0]);setYear(String(garageModelYears('KTM',models.KTM[0]).at(-1)));}else{setCustom(true);setMake('');setModel('');}}}><Text style={{color:colors.text,fontWeight:'700'}}>{custom?'Pick from the list instead':'My bike isn’t listed'}</Text></Pressable></>}
  </Card>}
  {settingsMode&&(Object.entries(garageFieldGroups) as [string,{key:string;label:string;hint?:string;numeric?:boolean;unit?:string;placeholder?:string;options?:string[];more?:boolean;multi?:boolean}[]][]).map(([group,list])=><Card key={group}><Text style={{color:colors.text,fontSize:17,fontWeight:'800'}}>{group}</Text><Text style={{color:'#adb5c1',fontSize:13}}>{groupNotes[group]??''}</Text>{list.filter(f=>!f.more).map(fieldWithHint)}{list.some(f=>f.more)&&<Pressable accessibilityRole="button" onPress={()=>setMoreOpen({...moreOpen,[group]:!moreOpen[group]})}><Text style={{color:colors.text,fontWeight:'700'}}>{moreOpen[group]?'Less':'More'}</Text></Pressable>}{moreOpen[group]&&list.filter(f=>f.more).map(fieldWithHint)}</Card>)}{!editing&&<Card><Text style={{color:colors.text,fontSize:17,fontWeight:'800'}}>Parts and work done</Text><Text style={{color:'#adb5c1',fontSize:13}}>{editing?'Exhaust, suspension work, clutch, tires and everything else fitted go on the build sheet, so BAK has one place to read them.':'After you save, add what’s fitted on the build sheet: exhaust, suspension work, clutch, tires and the rest.'}</Text></Card>}
  {/* The form is long: a save problem shows here, by the button, not only at the top of the page. */}
  {!!notice&&!busy&&<Notice text={notice}/>}
  <Button disabled={busy} title={busy?'Saving…':!editing&&!settingsMode?'Add to Garage':'Save'} onPress={()=>void save()}/>{c.bikes.length>0&&<Button secondary disabled={busy} title="Cancel" onPress={()=>{load(undefined,true);setFormOpen(false);}}/>}
  {/* Deleting lives here, at the bottom of Edit details, not in the everyday Garage list. */}
  {editing&&!settingsMode&&(()=>{const eb=c.bikes.find(x=>x.id===editing);return eb?<View style={{marginTop:18,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#2a2f39'}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`Delete this bike, ${eb.nickname||`${eb.model_year} ${eb.manufacturer} ${eb.model}`}`} disabled={busy} onPress={()=>Alert.alert(`Delete ${eb.nickname||`${eb.model_year} ${eb.manufacturer} ${eb.model}`}?`,`${eb.engine_hours!=null?`The one with ${eb.engine_hours} hours. `:''}This also removes its build sheet, chats, photos and service log. It can’t be undone.`,[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void remove(eb.id).then(()=>setFormOpen(false))}])} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:14,paddingVertical:15,opacity:pressed?0.6:1})}>
    <Icon name="trash" size={21} color="#e88a95"/><View style={{flex:1,gap:2}}><Text style={{color:'#f0a8b0',fontSize:16,fontWeight:'600'}}>Delete this bike</Text><Text style={{color:'#adb5c1',fontSize:13}}>Removes it with its build sheet, chats, photos and service log</Text></View>
   </Pressable>
  </View>:null;})()}
 </>;})()}
 {(()=>{const sb=c.bikes.find(x=>x.id===editing);return sb?<FirstSetupSheet visible={freshOpen} bike={sb} onClose={()=>setFreshOpen(false)} onSaved={()=>{/* the open settings form picks the saved values up through the merge effect above */void c.reload().catch(()=>{});}} onAsk={q=>{setFreshOpen(false);setFormOpen(false);navigation.navigate('Ask BAK',{mode:'setup',prompt:q,promptToken:randomUUID()});}}/>:null;})()}
 </Page>}
// A bike change remounts all conversational state before the next paint.
function Chat(props:BottomTabScreenProps<Tabs,'Ask BAK'>){const{bike}=useContext(Ctx);return <ChatForBike key={chatScope(bike)} {...props}/>;}
function useAlive(){const alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);return alive;}
function ChatForBike({route,navigation}:BottomTabScreenProps<Tabs,'Ask BAK'>){
 const{bike,session,reload,bikes,select,setColorMode}=useContext(Ctx),[aiOk,setAiOk]=useState(()=>isStaff(session)||readProgress<boolean>(session.user.id,'ai-consent-'+AI_CONSENT_VERSION,false)===true),[triage,setTriage]=useState(false),[rideLogs,setRideLogs]=useState<SetupLog[]>([]),[threads,setThreads]=useState<Conversation[]>([]),[id,setId]=useProgress(session.user.id,`chat-thread-${bike?.id??'none'}`,''),[messages,setMessages]=useState<Message[]>([]),[draft,setDraft,draftError]=useProgress(session.user.id,`chat-draft-${bike?.id??'none'}`,''),[mode,setModeState]=useState<Conversation['mode']>('ask'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 // The used-up moment and the quiet nudge (shared/pro-flow.ts): the card sits where the answer would be; the nudge is one line under the composer, dismissed for the session by its key.
 const[limit,setLimit]=useState<LimitState|null>(null),[usage,setUsage]=useState<UsageView|null>(null),[nudgeHidden,setNudgeHidden]=useState('');
 // Answers this account has had on this phone: the upgrade line shows right after the 3rd, 10th and 25th (shared/pro-flow.ts).
 const [answered,setAnswered]=useProgress(session.user.id,'answers-count',0);
 const openPro=()=>navigation.navigate('Pro');const refreshUsage=()=>api<UsageView>('/api/usage').then(u=>{if(alive.current)setUsage(u);return u;});
 async function nextSet(){await api('/api/usage/next-set','POST',{});if(!alive.current)return;setLimit(null);setNotice('Your next free set is ready. Send your question again.');void refreshUsage().catch(()=>{});}
 // The mode a new conversation is created with is read from this ref at send time, so a screen opened with a mode and a
 // prompt in the same navigation (first setup's "Save and get my setup") starts a 'setup' conversation, not 'ask'.
 const modeRef=useRef(mode);const setMode=(m:Conversation['mode'])=>{modeRef.current=m;setModeState(m);};
 // What Ask BAK's confirm cards run with: the rider's own session and this app's screens.
 useEffect(()=>{setRideHoursListener(()=>{void reload();});return()=>setRideHoursListener(null);},[reload]);
 const appHost:AppActionHost={api:(path,method,body)=>api('/api'+path,method,body),bikes,refreshBikes:reload,selectBike:select,setTheme:setColorMode,newId:randomUUID,
  open:(screen:AppScreen)=>{if(screen==='specs')openPartsTab('specs');const to:Record<AppScreen,keyof Tabs>={home:'Home',garage:'Garage',build_sheet:'Garage',ask:'Ask BAK',community:'Community',events:'Events',messages:'Messages',workshop:'Workshop',setup_log:'Setup',maintenance:'Maintenance',specs:'Specs',account:'Account'};
   if(screen==='build_sheet')navigation.navigate('Garage',{open:'build',token:randomUUID()});else navigation.navigate(to[screen] as never);},
  draftPost:(category,body,photoIds)=>navigation.navigate('Community',{draft:{category,body,photoIds},draftToken:randomUUID()})};
 const[attached,setAttached]=useState<Photo[]>([]),[clip,setClip]=useState<{duration:number;frames:number[]}|null>(null),[focus,setFocus]=useState<CoachFocus|null>(null),[slowmo,setSlowmo]=useState(false),[compareTo,setCompareTo]=useState<string|null>(null),[where,setWhere]=useState<string|null>(null),[uploading,setUploading]=useState(0);
 const[agreedBefore]=useState(()=>AI_CONSENT_PREVIOUS.some(v=>readProgress<boolean>(session.user.id,'ai-consent-'+v,false)===true));
 const returning=()=>agreedBefore||messages.length>0||threads.length>0;
 // Tuning notes for this bike: Save to bike under an answer, the note box under the chat. Saved to the account.
 const bikeNotes=useBikeNotes(bike);
 // Race mode: short, fast answers between motos. On by itself while race day is running; the rider can flip it either way.
 useIsFocused();const raceDay=readRaceDay(session.user.id),[fastPick,setFastPick]=useState<{day:string;on:boolean}|null>(null),fast=fastPick&&fastPick.day===new Date().toDateString()?fastPick.on:!!raceDay;
 const[live,setLive]=useState<{question:string;summary:string;answer:string}|null>(null);
 const alive=useAlive(),refreshVersion=useRef(createRequestGate()),sending=useRef(false),request=useRef<{id:string;text:string;conversation:string}|null>(readProgress(session.user.id,`chat-request-${bike?.id??'none'}`,null));
 // Find a part: one quiet line under the first answer in this chat that says a wear part needs replacing (and only if the rider left it on).
 const offerOn=readProgress<boolean>(session.user.id,'parts-offer',true)!==false;
 // The newest answer that talks about a part carries the parts, so a later part question gets its own.
 const offer=useMemo(()=>{if(!offerOn)return null;for(let i=messages.length-1;i>=0;i--){const m=messages[i];if(m.role==='user'||!m.response?.answer)continue;const o=partOffer(m.response.answer,{offeredAlready:false,enabled:true});if(o)return {id:m.id,query:o.query,msg:''};
  // The rider asked about a part themselves (which one, does it fit): match their question the way Ask BAK did.
  const asked=messages[i-1]?.role==='user'?String(messages[i-1].content??''):'';if(asked&&SHOPPING_QUESTION.test(asked))return {id:m.id,query:'',msg:asked.slice(0,400)};}return null;},[messages,offerOn]);
 function rememberRequest(value:{id:string;text:string;conversation:string}|null){try{writeProgress(session.user.id,`chat-request-${bike?.id??'none'}`,value);request.current=value;}catch{if(value)throw new Error('This device could not save the question for safe retry. Free some storage and try again.');request.current=null;setNotice('Your answer is available, but this device could not clear its saved retry record. Refresh history before resending.');}}
 useEffect(()=>{if(route.params?.mode&&!sending.current)setMode(route.params.mode);},[route.params?.mode,route.params?.troubleToken]);
 // Opened from a race setup: show that conversation.
 useEffect(()=>{const p=route.params;if(!p?.thread||!p.threadToken||usedLinkTokens.has(p.threadToken)||sending.current)return;usedLinkTokens.add(p.threadToken);refreshVersion.current.invalidate();setId(p.thread);setMessages([]);setNotice('');setMode(threads.find(t=>t.id===p.thread)?.mode??'ask');},[route.params?.threadToken]);
 // "Something’s wrong?" on Home: the rider lands in the step-by-step questions, not an empty box with nothing said.
 useEffect(()=>{const t=route.params?.troubleToken;if(!t||usedLinkTokens.has(t)||!bike||sending.current)return;usedLinkTokens.add(t);if(id||messages.length)newChat();setMode('diagnose');setTriage(true);},[route.params?.troubleToken,bike?.id]);
 const appliedContext=useRef(readProgress(session.user.id,`chat-context-token-${bike?.id??'none'}`,''));
 useEffect(()=>{const params=route.params;if(!bike||!params?.context||!params.contextToken||params.contextBikeId!==bike.id||sending.current||appliedContext.current===params.contextToken)return;const next=appendWorkshopContext(draft,params.context);if(!setDraft(next))return;appliedContext.current=params.contextToken;try{writeProgress(session.user.id,`chat-context-token-${bike.id}`,params.contextToken);}catch{setNotice('Workshop context was added, but its receipt could not save on this device.');}if(next.length>8000)setNotice('Your draft and workshop context are preserved. Shorten the message to 8,000 characters before sending.');},[route.params?.contextToken,busy,bike?.id]);
 const refresh=useCallback(async()=>{if(!id||sending.current||!alive.current)return;const version=refreshVersion.current.begin();try{const r=await api<Message[]>(`/api/messages?conversation_id=${id}`);if(alive.current&&refreshVersion.current.accepts(version))setMessages(r);}catch(e){if(alive.current&&refreshVersion.current.accepts(version))setNotice(errorText(e));}},[id,alive]);
 useEffect(()=>{let active=true;if(bike)api<Conversation[]>(`/api/conversations?bike_id=${bike.id}`).then(r=>{if(active)setThreads(r);}).catch(e=>{if(active)setNotice(errorText(e));});return()=>{active=false;};},[bike?.id]);
 useEffect(()=>{void refresh();return()=>{refreshVersion.current.invalidate();};},[refresh]);
 useEffect(()=>{void refreshUsage().catch(()=>{});},[bike?.id]);
 useEffect(()=>{let live=true;if(bike)api<SetupLog[]>(`/api/setup-logs?bike_id=${bike.id}`).then(l=>{if(live)setRideLogs(l);}).catch(()=>{});return()=>{live=false;};},[bike?.id]);
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});return()=>sub.remove();},[refresh]);
 // Guided jobs and workshop voice: commands are handled on the phone; questions go to BAK with the current step.
 const job=useGuidedJobNative(session.user.id,bike),heardRef=useRef<(t:string)=>void>(()=>{}),voice=useNativeVoice(t=>heardRef.current(t));
 const[jobLine,setJobLine]=useState('');
 const say=(t:string)=>{if(!t)return;setJobLine(t);if(voice.on)voice.speak(toSpeech(t));};
 heardRef.current=t=>{const cmd=parseGuidedInput(t,true);if(cmd.kind==='ignore'||cmd.kind==='wake')return;if(cmd.kind==='sleep'){voice.disable();setJobLine('Workshop mode paused.');return;}if(cmd.kind==='question'){if(sending.current){voice.speak('Still working on the last one.');return;}void send(cmd.text);return;}say(job.handle(cmd));};
 function submit(){const typed=draft.trim();if(job.run&&typed){const cmd=parseGuidedInput(typed,false);if(cmd.kind!=='question'&&cmd.kind!=='ignore'&&cmd.kind!=='wake'){setDraft('');if(cmd.kind==='sleep')voice.disable();else say(job.handle(cmd));return;}}void send();}
 async function send(spoken?:string,photos?:Photo[]){
  const photosNow=photos??(spoken===undefined?attached:[]),clipNow=spoken===undefined?clip:null;
  const text=(spoken??draft).trim()||(clipNow?'Coach me on this clip.':photosNow.length?'What do you see in these photos?':'');
  // A starter line from the Garage ("About my 2025 Yamaha YZ250X as it’s built now:") is not a question yet: keep it in the box and ask for the rest.
  if(spoken===undefined&&!clipNow&&!photosNow.length&&/^About my .{3,80}:$/.test(text)){setNotice('Add your question after the colon, then send.');return;}
  if(!bike||!text.trim()||sending.current)return;
  sending.current=true;refreshVersion.current.invalidate();setBusy(true);setNotice('');setLimit(null);
  try{
   let conversation=id;
   const modeNow=modeRef.current;
   if(!conversation){const body={bike_id:bike.id,title:text.trim().slice(0,100),mode:modeNow},attemptKey=`conversation-create-${bike.id}-${modeNow}`,attempt=createAttempt(readProgress(session.user.id,attemptKey,null),body,randomUUID);writeProgress(session.user.id,attemptKey,attempt);const r=await api<Conversation>('/api/conversations','POST',{...body,create_id:attempt.id});if(!alive.current)return;conversation=r.id;if(setId(conversation)){try{writeProgress(session.user.id,attemptKey,null);}catch{}}setThreads(old=>old.some(t=>t.id===r.id)?old:[r,...old]);}
   rememberRequest(retryRequest(request.current,text,conversation,randomUUID));
   if(alive.current)setLive({question:text,summary:'',answer:''});
   // The question leaves the box the moment it is sent (it shows above as the rider's message). It comes back only if the send fails.
   if(spoken===undefined&&alive.current)setDraft('');
   const sent=await apiStream<{message:Message;request_id:string}>('/api/chat',{conversation_id:conversation,message:text,request_id:request.current!.id,tz:(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||undefined;}catch{return undefined;}})(),...(fast?{race:raceDay?.track?{track:raceDay.track.slice(0,120)}:{}}:{}),...(job.guided?{guided:job.guided}:{}),...(voice.on?{voice:true}:{}),...(photosNow.length?{photo_ids:photosNow.map(p=>p.id),...(clipNow?{media:{kind:'clip' as const,...clipNow,...(focus?{focus}:{}),...(slowmo?{slowmo:true}:{}),...(compareTo?{compare_to:compareTo}:{}),...(where?{track:where}:{})}}:focus?{media:{kind:'photos' as const,focus,...(where?{track:where}:{})}}:{})}:{})},event=>{if(event.type==='draft'&&alive.current)setLive(l=>l&&{...l,summary:String(event.summary||''),answer:String(event.answer||'')});});
   if(!alive.current)return;
   follow.current=true;setMessages(old=>[...old,sent.message]);maybeAskForReview(sent.message.response?.kind);if(spoken===undefined){setDraft('');setAttached([]);setClip(null);setFocus(null);setSlowmo(false);setCompareTo(null);setWhere(null);void coachingSessions.reload();}rememberRequest(null);
   if(voice.on&&sent.message.response)voice.speak(toSpeech(sent.message.response.answer||sent.message.response.summary));
   const r=await api<Message[]>(`/api/messages?conversation_id=${conversation}`);
   if(!alive.current)return;
   setMessages(r);success();void api('/api/receipts','POST',{request_id:sent.request_id}).catch(()=>{});
   try{setAnswered(readProgress<number>(session.user.id,'answers-count',0)+1);}catch{}
   // The answer is in; now (never during it) the nudge can learn whether that set just finished.
   void refreshUsage().catch(()=>{});
  }catch(e){if(alive.current){
   if(spoken===undefined&&draft.trim())setDraft(draft);
   // Allowance used up: the card where the answer would be, the question still in the box. Anything else keeps the ordinary notice.
   const card=e instanceof ApiError&&isLimitStatus(e.status)?limitCard(await refreshUsage().catch(()=>null),true):null;
   if(!alive.current)return;if(card){setLimit(card);rememberRequest(null);}else setNotice(errorText(e));
   if(e instanceof ApiError&&e.status===409&&e.message.includes('failed'))rememberRequest(null);}}
  finally{sending.current=false;if(alive.current){setBusy(false);setLive(null);}}
 }
 // From Siri ("Ask BAK MX …"): send the spoken question for the active bike; before AI consent it waits in the box.
 useEffect(()=>{const p=route.params;if(!p?.promptToken||usedLinkTokens.has(p.promptToken)||!bike)return;usedLinkTokens.add(p.promptToken);const text=p.prompt?.trim();if(!text)return;if(aiOk&&!sending.current)void send(text);else setDraft(text);},[route.params?.promptToken,bike?.id,aiOk]);
 // Garage › Coaching: straight to picking a clip.
 useEffect(()=>{const t=route.params?.clip;if(!t||usedLinkTokens.has(t)||!bike||!aiOk)return;usedLinkTokens.add(t);void attachClip();},[route.params?.clip,bike?.id,aiOk]);
 // "Snap a part": straight to the camera, the photo lands in the message box.
 useEffect(()=>{const t=route.params?.camera;if(!t||usedLinkTokens.has(t)||!bike||!aiOk)return;usedLinkTokens.add(t);void attach('camera');},[route.params?.camera,bike?.id,aiOk]);
 // "Check it with a photo" (chips under the box, Workshop): the shot tip, camera or library, then BAK reads that one photo.
 async function runPhotoCheck(id:PhotoCheckId){const check=photoCheck(id);if(!check||!bike||sending.current||uploading)return;const source=await photoCheckSource(id);if(!source)return;try{const [asset]=await pickImages(source,1);if(!asset)return;setUploading(1);const photo=await uploadPhoto(asset,'chat',bike.id);setUploading(0);await send(check.prompt,[photo]);}catch(e){setNotice(errorText(e));}finally{setUploading(0);}}
 useEffect(()=>{const p=route.params;if(!p?.photoCheck||!p.photoCheckToken||usedLinkTokens.has(p.photoCheckToken)||!bike||!aiOk)return;usedLinkTokens.add(p.photoCheckToken);void runPhotoCheck(p.photoCheck);},[route.params?.photoCheckToken,bike?.id,aiOk]);

 // The conversation follows the answer: a sent question scrolls to the bottom and keeps up while the reply fills in; an
 // opened chat starts at its latest exchange. A rider who scrolls up stops the following until the next send.
 const chatScroll=useRef<ScrollView>(null),follow=useRef(true),inputRef=useRef<TextInput>(null),[composing,setComposing]=useState(false),kbUp=useKeyboardHeight()>0;
 useEffect(()=>{follow.current=true;},[id]);
 const followEnd=(animated:boolean)=>{if(follow.current)chatScroll.current?.scrollToEnd({animated});};
 // A new chat is a plain question again: the mode a Home shortcut opened (diagnose, setup) belongs to that chat only.
 const newChat=()=>{if(sending.current)return;refreshVersion.current.invalidate();setId('');setMessages([]);setDraft('');setNotice('');setLimit(null);rememberRequest(null);follow.current=true;setMode('ask');};
 // Opening an existing chat adopts that chat's mode, so its replies keep the shape it was started with.
 const openThread=(v:string)=>{if(sending.current)return;if(!v){newChat();return;}refreshVersion.current.invalidate();setId(v);setMessages([]);setDraft('');setNotice('');setLimit(null);rememberRequest(null);follow.current=true;setMode(threads.find(t=>t.id===v)?.mode??'ask');};
 const coachingSessions=useCoachingSessions(bike?.id,true),recentTracks=[...new Set(rideLogs.map(l=>l.track?.trim()).filter((t):t is string=>!!t))].slice(0,4);
 const canSend=!busy&&!!bike&&!uploading&&(!!draft.trim()||attached.length>0)&&draft.length<=8000;
 // Talk to BAK takes the send button's place while the box is empty (testers only until voice launches).
 const voiceStatus=useVoiceStatus(),talkReady=!!voiceStatus&&voiceStatus.why!=='not_in_test',[talk,setTalk]=useState(false);
 // Workshop's own listening and a voice conversation cannot share the microphone: opening Talk to BAK pauses workshop
 // listening and closing it turns it back on.
 const resumeWorkshop=useRef(false),openTalk=()=>{if(voice.on){resumeWorkshop.current=true;voice.disable();}setTalk(true);};
 // Home's Talk to BAK button lands here and opens the voice sheet.
 useEffect(()=>{const t=route.params?.talkToken;if(!t||usedLinkTokens.has(t)||!talkReady||!bike)return;usedLinkTokens.add(t);openTalk();},[route.params?.talkToken,talkReady,bike?.id]);
 async function attachClip(){if(attached.length||!bike)return;try{const c=await pickClipFrames();if(!c)return;setUploading(c.frames.length);const done:typeof attached=[];for(const f of c.frames){done.push(await uploadPhoto(f.asset,'chat',bike.id));setUploading(n=>Math.max(0,n-1));}setAttached(done);setClip({duration:c.duration,frames:c.frames.map(f=>Math.round(f.time*100)/100)});}catch(e){setNotice(errorText(e));}finally{setUploading(0);}}
 async function attach(from?:'camera'|'library'){if(attached.length>=4||clip||!bike)return;const source=from??await chooseChatSource();if(!source)return;if(source==='video'){/* Clip coaching is Pro; the server checks too. */const u=await api<{tier:Tier}>('/api/usage').catch(()=>null);if(u&&!canCoachClips(u.tier)){Alert.alert('Pro feature',CLIP_PRO_NOTE);return;}await attachClip();return;}try{const picked=await pickImages(source,4-attached.length);if(!picked.length)return;setUploading(picked.length);for(const a of picked){const p=await uploadPhoto(a,'chat',bike.id);setAttached(old=>[...old,p]);setUploading(n=>Math.max(0,n-1));}}catch(e){setNotice(errorText(e));}finally{setUploading(0);}}
 // The composer: the message on top with room to write, one row of controls under it (like the chat apps riders know).
 const iconBtn={width:34,height:36,borderRadius:18,alignItems:'center' as const,justifyContent:'center' as const};
 const chip={flexDirection:'row' as const,alignItems:'center' as const,gap:4,height:32,paddingHorizontal:9,borderRadius:16,borderWidth:1,borderColor:'#2a2f39',backgroundColor:'rgba(255,255,255,0.03)'},chipText={color:'#c9cfd9',fontSize:13,fontWeight:'600' as const,flexShrink:1};
 const blank=!id&&messages.length===0&&!draft.trim(),hasChats=threads.length>0||!!id,bikeChip=<>{/* Several bikes, saved chats and Race on is the row at its tightest: the moto icon steps aside so the name and its chevron stay. */!(fast&&bikes.length>1&&hasChats)&&<Icon name="moto" size={15} color="#b2b9c4"/>}<Text numberOfLines={1} ellipsizeMode="tail" style={chipText}>{bike?.model}</Text></>;
 const composer=aiOk&&bike&&!triage?<View style={{paddingHorizontal:14,paddingTop:12,paddingBottom:10,gap:8}}>
  {busy&&!live&&<WorkingLine fast={fast}/>}
  {(attached.length>0||uploading>0)&&<View>{clip&&<Text style={{color:'#adb5c1',fontSize:12.5,marginBottom:6}}>Clip · {attached.length} frames from {clip.duration.toFixed(1)} s · BAK reads them in order</Text>}{attached.length>0&&!uploading&&<><FocusChips focus={focus} onFocus={setFocus} slowmo={clip?slowmo:null} onSlowmo={setSlowmo} tracks={recentTracks} where={where} onWhere={setWhere}/>{clip&&!!coachingSessions.sessions?.length&&<CompareChips sessions={coachingSessions.sessions} focus={focus} value={compareTo} onChange={setCompareTo}/>}</>}<AttachedPhotos photos={attached} uploading={uploading} size={clip?44:60} onRemove={id=>{if(clip){const all=attached;setAttached([]);setClip(null);setFocus(null);setSlowmo(false);setCompareTo(null);for(const p of all)void api('/api/photos?id='+p.id,'DELETE').catch(()=>{});return;}setAttached(old=>{const left=old.filter(p=>p.id!==id);if(!left.length)setFocus(null);return left;});void api('/api/photos?id='+id,'DELETE').catch(()=>{});}}/></View>}
  <TextInput ref={inputRef} onFocus={()=>setComposing(true)} onBlur={()=>setComposing(false)} accessibilityLabel="Message BAK" multiline editable={!busy} value={draft} onChangeText={setDraft} maxLength={8000} placeholder={job.run?'Ask about this step, or type next / back':'What’s the bike doing?'} placeholderTextColor="#7d8593" selectionColor={colors.accent} style={{color:colors.text,fontSize:16.5,lineHeight:22,minHeight:36,maxHeight:124,paddingTop:5,paddingBottom:5,paddingHorizontal:2}}/>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6}}>
   {/* Left: add a photo, start over, which bike. The bike name gives up width first, so nothing else is ever squeezed. */}
   <View style={{flexDirection:'row',alignItems:'center',gap:2,flexShrink:1,minWidth:0,marginLeft:-6}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Add photos or a riding clip for BAK" disabled={busy||attached.length>=4||!!clip||!!uploading} onPress={()=>void attach()} hitSlop={4} style={({pressed})=>[iconBtn,{opacity:busy||attached.length>=4?0.35:pressed?0.6:1}]}><Icon name="camera" size={22} color="#c9cfd9"/></Pressable>
    <Pressable haptic="select" accessibilityRole="button" accessibilityLabel="New chat" accessibilityHint="Starts a fresh conversation; your earlier chats stay under Chats" accessibilityState={{disabled:busy||blank}} disabled={busy||blank} onPress={newChat} hitSlop={4} style={({pressed})=>[iconBtn,{opacity:busy||blank?0.35:pressed?0.6:1}]}><Icon name="compose" size={21} color="#c9cfd9"/></Pressable>
    {bikes.length>1?<PickButton title="Current bike" accessibilityLabel={`Bike: ${bike.model_year} ${bike.manufacturer} ${bike.model}. Change`} disabled={busy} shrink value={bike.id} options={bikes.map(b=>({value:b.id,label:`${b.model_year} ${b.manufacturer} ${b.model}`}))} onChange={select}><View style={[chip,{marginLeft:6}]}>{bikeChip}<Icon name="chevronDown" size={12} color="#8f97a4"/></View></PickButton>
    :<View accessible accessibilityLabel={`Bike: ${bike.model_year} ${bike.manufacturer} ${bike.model}`} style={[chip,{marginLeft:6,flexShrink:1,minWidth:0}]}>{bikeChip}</View>}
   </View>
   {/* Right: earlier chats, race mode, send. */}
   <View style={{flexDirection:'row',alignItems:'center',gap:4,flexShrink:0}}>
    {hasChats&&<PickButton title="Your chats" accessibilityLabel={`Chats: ${id?threads.find(t=>t.id===id)?.title??'this chat':'new chat'}. Change`} disabled={busy} value={id} options={[{value:'',label:'New chat'},...threads.map(t=>({value:t.id,label:`${chatTopic(t.title,t.mode)} · ${t.title}`}))]} onChange={openThread}><View style={iconBtn}><Icon name="history" size={21} color="#c9cfd9"/></View></PickButton>}
    <Pressable haptic="select" accessibilityRole="switch" accessibilityState={{checked:fast}} accessibilityLabel="Race mode: short, fast answers" accessibilityHint={fast?'On. Answers are the one change to make, short.':'Off. Answers are full depth.'} disabled={busy} onPress={()=>setFastPick({day:new Date().toDateString(),on:!fast})} hitSlop={4} style={({pressed})=>[fast?[chip,{height:36,borderRadius:18,paddingHorizontal:10,borderColor:colors.accent,backgroundColor:tint(0.14)}]:iconBtn,{opacity:pressed?0.7:1}]}><Icon name="bolt" size={fast?15:21} color={fast?colors.accent:'#c9cfd9'}/>{fast&&<Text numberOfLines={1} style={{color:colors.text,fontSize:13.5,fontWeight:'700'}}>Race</Text>}</Pressable>
    {talkReady&&!draft.trim()&&!attached.length&&!busy&&!!bike?<Pressable haptic="press" accessibilityRole="button" accessibilityLabel="Talk to BAK" accessibilityHint="Opens a voice conversation about your bike" onPress={openTalk} style={({pressed})=>[{width:38,height:38,borderRadius:19,marginLeft:2,alignItems:'center',justifyContent:'center'},blueLift,pressed&&{transform:[{translateY:1}]}]}>{({pressed})=><><BlueFace radius={19} pressed={pressed}/><Icon name="voice" size={20} color="#ffffff" weight={2.2}/></>}</Pressable>:
    <Pressable haptic="press" accessibilityRole="button" accessibilityLabel="Send to BAK" accessibilityState={{disabled:!canSend}} disabled={!canSend} onPress={submit} style={({pressed})=>[{width:38,height:38,borderRadius:19,marginLeft:2,backgroundColor:canSend?'transparent':'#23272f',alignItems:'center',justifyContent:'center'},canSend&&blueLift,pressed&&{transform:[{translateY:1}]}]}>{({pressed})=><>{canSend&&<BlueFace radius={19} pressed={pressed}/>}{busy?<ActivityIndicator size="small" color={colors.text}/>:<Icon name="arrowUp" size={20} color={canSend?'#ffffff':'#7d8593'} weight={2.2}/>}</>}</Pressable>}
   </View>
  </View>
  {(()=>{const n=composerNudge(usage)??valueNudge(usage,answered);return n&&n.key!==nudgeHidden&&!limit?<ComposerNudge text={n.text} action={n.action} onPress={()=>{if(n.action==='pro')openPro();else void nextSet().catch(e=>setNotice(errorText(e)));}} onDismiss={()=>setNudgeHidden(n.key)}/>:null;})()}
 </View>:null;
 // The empty chat: the phrase, the cue and starters, shown until there is a message or a live answer.
 const empty=messages.length===0&&!live,hero=empty&&aiOk&&!!bike&&!triage&&!job.run;
 const focusInput=()=>inputRef.current?.focus();
 // Typing in the message box with the keyboard up: the empty chat keeps to the phrase, the line and the starters, which all fit above the box.
 const typing=hero&&composing&&kbUp;
 // Before consent the footer is the Agree button, so it sits above the tab bar from the start instead of under it.
 const agree=!aiOk?<View style={{padding:12}}><Button title={aiConsentAgree} onPress={()=>{try{writeProgress(session.user.id,'ai-consent-'+AI_CONSENT_VERSION,true);}catch{}setAiOk(true);}}/></View>:null;
 return <Page title="" fill={hero} footer={agree??composer} footerForAction={!aiOk} scrollRef={chatScroll} onContentSizeChange={()=>{/* the empty chat stays put when the keyboard opens: the phrase and starters remain in view */if(!hero)followEnd(messages.length>0);}} onScrollBeginDrag={()=>{follow.current=false;}}>
  <TalkSheet visible={talk} job={job.run&&job.procedure?{title:job.procedure.title,guided:job.guided??null,command:heard=>{const cmd=parseGuidedInput(heard,false);return cmd.kind==='question'||cmd.kind==='ignore'||cmd.kind==='wake'||cmd.kind==='sleep'?null:job.handle(cmd)||null;}}:undefined} onClose={()=>{setTalk(false);if(resumeWorkshop.current){resumeWorkshop.current=false;void voice.enable();}void api<Conversation[]>('/api/conversations').then(r=>{if(alive.current)setThreads(r);}).catch(()=>{});}} bike={bike} ownerId={session.user.id} host={appHost} onSaved={()=>void reload()}/>
 {/* The bike, chats and race mode live on the composer (like other chat apps), so the conversation gets the screen. */}
 {(empty&&!hero||!bike)&&<View style={{gap:14}}>{empty&&!hero&&<PageTitle>Ask BAK</PageTitle>}
  {!bike&&<NoBike what="to ask about it"/>}
 </View>}
 <Notice text={notice||draftError}/>
 {messages.map((m,mi)=>m.role==='user'?<View key={m.id} style={{alignSelf:'flex-end',maxWidth:'85%',gap:6}}>{!!m.photos?.length&&<MessagePhotos photos={m.photos} times={m.media?.kind==='clip'&&m.media.frames.length===m.photos.length?m.media.frames:undefined}/>}<View style={{alignSelf:'flex-end'}}><MetalBubble><CopyText style={{color:colors.text,fontSize:15.5,lineHeight:22}}>{m.content}</CopyText></MetalBubble></View></View>:<Card key={m.id}><View style={{flexDirection:'row',alignItems:'center',gap:7}}><Eyebrow>BAK</Eyebrow></View>{!m.response?.answer&&<Copy>{m.response?.summary??m.content}</Copy>}{m.response&&<>
 
 {!!m.response.answer&&<RichText text={m.response.answer} frames={clipOf(messages[mi-1])}/>}{m.id===offer?.id&&!!bike&&!busy&&<PartOfferLine bikeId={bike.id} query={offer.query} msg={offer.msg} answer={m.response.answer} onOpen={q=>openFindPart(q,()=>{openPartsTab('find');navigation.navigate('Specs');})}/>}{!!m.response.setup_changes?.length&&<><Copy strong>Try in this order — one at a time</Copy>{m.response.setup_changes.map((c,i)=><View key={i} style={{gap:3}}><Text style={{color:colors.text,fontSize:16,fontWeight:'700'}}>{i+1}. {c.setting}: {c.change}</Text><Copy>{c.expect}</Copy><Copy>Go back if: {c.go_back_if}</Copy></View>)}{bike&&<RideCheckCard bike={bike} messageId={m.id} changes={m.response.setup_changes} logged={rideLogs.find(l=>l.settings?.bak_suggestion===m.id)} onLogged={l=>setRideLogs([l,...rideLogs])} onAsk={setDraft}/>}</>}{bike&&!!m.response.garage_updates?.length&&<GarageUpdatesCard bike={bike} updates={m.response.garage_updates} onSaved={()=>{void reload();}}/>}{!!m.response.app_actions?.length&&<AppActionsCard ownerId={session.user.id} messageId={m.id} actions={m.response.app_actions} host={appHost}/>}{messages[mi-1]?.role==='user'&&<RodeTrackOffer text={messages[mi-1].content} at={messages[mi-1].created_at}/>}{m.response.next_step&&<View style={{gap:6,borderLeftWidth:2,borderLeftColor:colors.accent,paddingLeft:12}}><Eyebrow>{m.response.kind==='setup'?'DO THIS FIRST':'YOUR NEXT STEP'}</Eyebrow><CopyText style={{color:colors.text,fontSize:16,fontWeight:'700',lineHeight:23}}>{m.response.next_step.action}</CopyText>{!!m.response.next_step.purpose&&<Copy>{m.response.next_step.purpose}</Copy>}{m.response.next_step.stop_conditions.map((t,i)=><Copy key={i}>Safety: {t}</Copy>)}</View>}
 {!!messages[mi-1]?.media&&(()=>{const sess=coachingSessions.sessions?.find(x=>x.message_id===m.id);return sess?<TriedCard messageId={m.id} tried={sess.tried} onSaved={()=>void coachingSessions.reload()} onAsk={setDraft}/>:null;})()}
{mi===messages.length-1&&messages[mi-1]?.role==='user'&&HEADING_OUT.test(messages[mi-1].content)&&<RideSafetyOffer/>}<AnswerNoteBar bike={bike} message={m} question={messages[mi-1]?.role==='user'?messages[mi-1].content:''} notes={bike?bikeNotes:undefined} extra={<AnswerDetails count={detailCount(m.response)}>{m.response.hypotheses.length>0&&<DetailSection title={`Possible causes (${m.response.hypotheses.length})`}>{m.response.hypotheses.map((h,i)=><View key={i} style={{gap:3}}><CopyText style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>{h.mechanism}</CopyText><Copy>{h.explains}</Copy><Copy>Points to it: {h.confirm}</Copy><Copy>Rules it out: {h.reject}</Copy></View>)}</DetailSection>}
 {m.response.unknowns.length>0&&<DetailSection title={`What BAK still needs to know (${m.response.unknowns.length})`}>{m.response.unknowns.map((u,i)=><Copy key={i}>• {u.replace(/[.;]\s*$/,'')}</Copy>)}</DetailSection>}
 {m.response.specifications.length>0&&<DetailSection title={`Published values used (${m.response.specifications.length})`}>{m.response.specifications.map((sp,i)=>{const f=splitFact(sp.value);return <View key={i} style={{flexDirection:'row',justifyContent:'space-between',gap:12,borderTopWidth:i?1:0,borderTopColor:colors.line,paddingVertical:8}}><Text style={{color:colors.text,fontSize:15,flex:1}}>{plainName(f.name)}</Text><CopyText style={{color:colors.text,fontSize:15,fontWeight:'700',maxWidth:'50%',textAlign:'right'}}>{f.value||'—'}</CopyText></View>;})}<Text style={{color:colors.muted,fontSize:12.5}}>From the manufacturer’s manual for this exact bike. Open Specs for the conditions and source.</Text></DetailSection>}
 {!!m.response.references?.length&&<DetailSection title={`Sources and experience (${m.response.references.length})`}>{m.response.references.map((reference,i)=><View key={i}><Copy strong>{reference.title}</Copy><Copy>{reference.attribution} · {reference.kind}</Copy>{reference.limitations.map((limit,n)=><Copy key={n}>{limit}</Copy>)}<LinkAction title="Read source" onPress={()=>{if(/^https?:\/\//.test(reference.url))void Linking.openURL(reference.url).catch(e=>setNotice(errorText(e)));}}/></View>)}</DetailSection>}{!!m.response.claims?.length&&<DetailSection title="How sure is this"><View style={{gap:4}}>{m.response.claims.map((c,i)=><Text key={i} style={{color:colors.muted,fontSize:13,lineHeight:19}}><Text style={{color:c.tier==='PUBLISHED'?'#bfe3c8':colors.accent,fontWeight:'700'}}>{TIER_LABELS[c.tier]}: </Text>{c.claim}</Text>)}</View></DetailSection>}</AnswerDetails>}/>{mi===messages.length-1&&!busy&&!limit&&!job.run&&<FollowUps items={followUps(m.response)} onPick={t=>{setDraft(t);inputRef.current?.focus();}}/>}</>}</Card>)}
 {limit&&!live&&<LimitCard state={limit} busy={busy} onPro={openPro} onNextSet={nextSet}/>}
 {!messages.length&&!live&&!triage&&!hero&&!job.run&&<View style={{gap:8,paddingTop:6}}><Text style={{color:colors.text,fontSize:22,fontWeight:'800',letterSpacing:-0.4}}>{bike?`Ask about your ${bike.model}`:'Ask BAK'}</Text><Copy>Tell it the way you’d tell your buddy: what you feel, where on the track, what you already tried. Add a photo if it helps.</Copy></View>}
 {!aiOk?<Card><Copy strong>{returning()?aiConsentUpdatedTitle:aiConsentTitle}</Copy>{returning()&&<Copy>{aiConsentUpdatedIntro}</Copy>}{aiConsentPoints.map(t=><Copy key={t}>• {t}</Copy>)}</Card>:<>
  {live&&<>
   <View style={{alignSelf:'flex-end',maxWidth:'85%'}}><MetalBubble><CopyText style={{color:colors.text,fontSize:15.5,lineHeight:22}}>{live.question}</CopyText></MetalBubble></View>
   {<Card><View accessible accessibilityLabel="BAK is writing" style={{flexDirection:'row',alignItems:'center',gap:10}}><Eyebrow>BAK</Eyebrow><ThinkingDots/></View>{!live.summary&&!live.answer&&<WorkingLine fast={fast}/>}{!!live.summary&&<Text style={{color:colors.text,fontSize:16.5,fontWeight:'700',lineHeight:23}}>{live.summary}</Text>}{!!live.answer&&<Text style={{color:colors.text,fontSize:15.5,lineHeight:22}}>{live.answer}</Text>}{!!(live.summary||live.answer)&&<Text style={{color:'#8b93a1',fontSize:12}}>Draft. Final checks run before it’s saved.</Text>}</Card>}
  </>}
  {bike&&!busy&&triage&&<TriageCard onDone={t=>{setDraft(t);setTriage(false);}} onCancel={()=>setTriage(false)}/>}
  {/* Empty chat, filling the space between the header and the message box on every phone: the phrase and cue (a tap starts typing) centred in whatever room is left above the starters, then four starters that fill the box, the two guided ways in, and Tuning notes straight under them. */}
  {hero&&bike&&<View style={{flexGrow:1,gap:typing?12:18}}>
   <View style={{flexGrow:1,justifyContent:'center',paddingVertical:typing?0:6}}><ChatHero model={bike.model} compact={typing} onPress={focusInput}/></View>
   <ChatStarters starters={chatStarters(bike)} onPick={st=>{setDraft(applyStarter(draft,st));focusInput();}}/>
   {!typing&&<AppHelpHint account={session.user.id} onUse={q=>{setDraft(q);focusInput();}}/>}
   <View style={{flexDirection:'row',gap:10,display:typing?'none':'flex'}}><EntryTile icon="pulse" title="Handling problem?" detail="Answer a few taps" onPress={()=>setTriage(true)}/>{mode==='ask'&&<GuidedJobCardNative compact job={job} voice={voice} onSay={say} busy={busy}/>}</View>
   {!typing&&<ChatProLine usage={usage} onPress={openPro}/>}
  </View>}
  {bike&&!triage&&!job.run&&!messages.length&&!live&&!hero&&<TileGrid><Tile icon="pulse" title="Handling problem?" detail="Answer a few taps and BAK writes it up" onPress={()=>setTriage(true)}/>{mode==='ask'&&<GuidedJobCardNative job={job} voice={voice} onSay={say} busy={busy}/>}</TileGrid>}
  {bike&&!!job.run&&mode==='ask'&&<GuidedJobCardNative job={job} voice={voice} onSay={say} busy={busy}/>}
  {!!jobLine&&!!job.run&&!/^(Step|Starting|Picking up) /.test(jobLine)&&<Notice text={jobLine}/>}
  {bike&&!triage&&!job.run&&messages.length>0&&<View style={{flexDirection:'row',gap:18,flexWrap:'wrap'}}><LinkAction muted title="Answer a few taps" onPress={()=>setTriage(true)}/>{!!id&&<LinkAction muted arrow={false} title="Refresh" disabled={busy} onPress={()=>void refresh()}/>}</View>}
 </>}
 {/* hidden, not removed, while typing: an open note keeps its words */}
 {bike&&<View style={typing||(!!live&&!messages.length)?{display:'none'}:undefined}><ChatNoteBox bike={bike} conversation={id} notes={bikeNotes} quiet={hero} collapsed={triage||!!job.run} onOpenGarage={()=>navigation.navigate('Garage',{open:'notes',token:randomUUID()})}/></View>}
 </Page>;
}
function Maintenance({navigation,route}:BottomTabScreenProps<Tabs,'Maintenance'>){const{bike,bikes,select}=useContext(Ctx);
 // A service-due notification names its bike: switch to it once (the link's token keeps a revisit from switching back).
 const want=route.params?.bike,linkToken=route.params?.token;useEffect(()=>{if(!want||!linkToken||usedLinkTokens.has(linkToken)||!bikes.some(b=>b.id===want))return;usedLinkTokens.add(linkToken);if(bike?.id!==want)select(want);},[want,linkToken,bikes.length]);
 return <MaintenanceForBike key={bikeScope(bike)} openWorkshop={()=>navigation.navigate('Workshop')}/>;}
/** Service rows from the server or cache, plus ones logged with no signal that are still waiting to send. */
function servicesWithPending(rows:ServiceEvent[],bikeId:string):ServiceEvent[]{
 const store=currentStore();if(!store)return rows;
 return withPending(rows,pending(store),'/api/services',w=>{const b=w.body as Partial<ServiceEvent>&{bike_id?:string};return b.bike_id===bikeId?{id:w.id,user_id:'',bike_id:bikeId,category:b.category??'',performed_at:b.performed_at??w.created_at,engine_hours:b.engine_hours??null,notes:b.notes??'',next_due_hours:b.next_due_hours??null,interval_source:b.interval_source??'',created_at:w.created_at}:null;},r=>r.performed_at);
}
function MaintenanceForBike({openWorkshop}:{openWorkshop:()=>void}){const pageBack=usePageBack();const planBike=useContext(Ctx).bike,[plan,setPlan]=useState<PlanItem[]|null>(null);useEffect(()=>{let live=true;setPlan(null);if(planBike)api<{items:PlanItem[]}>(`/api/service-plan?bike_id=${planBike.id}`).then(r=>{if(live)setPlan(r.items);}).catch(()=>{if(live)setPlan([]);});return()=>{live=false;};},[planBike?.id]);const{bike,session}=useContext(Ctx),[serviceDraft]=useState(()=>readProgress<{category:string;date:string;hours:string;notes:string;due:string;source:string}|null>(session.user.id,`service-draft-${bike?.id??'none'}`,null)),[events,setEvents]=useState<ServiceEvent[]>([]),[category,setCategory]=useState(serviceDraft?.category??'Engine oil'),[date,setDate]=useState(serviceDraft?.date??new Date().toISOString().slice(0,10)),[hours,setHours]=useState(serviceDraft?.hours??''),[notes,setNotes]=useState(serviceDraft?.notes??''),[due,setDue]=useState(serviceDraft?.due??''),[source,setSource]=useState(serviceDraft?.source??''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[adding,setAdding]=useState(false),[reminderOpen,setReminderOpen]=useState(!!serviceDraft?.due);const alive=useAlive(),mutation=useRef(false),version=useRef(createRequestGate());const refresh=useCallback(async()=>{if(!bike||!alive.current)return;const current=version.current.begin();const data=servicesWithPending(await api<ServiceEvent[]>(`/api/services?bike_id=${bike.id}`),bike.id);if(alive.current&&version.current.accepts(current))setEvents(data);},[bike?.id,alive]);useFocusEffect(useCallback(()=>{void refresh().catch(e=>setNotice(errorText(e)));},[refresh]));useEffect(()=>{if(!serviceDraft)setHours(bike?.engine_hours?.toString()??'');},[bike?.id]);useEffect(()=>{if(bike)try{writeProgress(session.user.id,`service-draft-${bike.id}`,{category,date,hours,notes,due,source});}catch{setNotice('This device could not save the service draft.');}},[category,date,hours,notes,due,source,bike?.id,session.user.id]);async function save(){if(!bike||mutation.current)return;mutation.current=true;setBusy(true);try{if(!category.trim()||!validServiceDate(date))throw new Error('Enter what you did and pick the date.');const body={bike_id:bike.id,category,performed_at:date,engine_hours:num(hours),notes,next_due_hours:num(due),interval_source:source},attemptKey=`service-create-${bike.id}`,attempt=createAttempt(readProgress(session.user.id,attemptKey,null),body,randomUUID);writeProgress(session.user.id,attemptKey,attempt);const savedSvc=await apiQueued<ServiceEvent>('/api/services',{...body,create_id:attempt.id},{...body,user_id:session.user.id,created_at:new Date().toISOString()} as Omit<ServiceEvent,'id'>,'Service');try{writeProgress(session.user.id,attemptKey,null);}catch{}if(body.next_due_hours!==null)void enablePushAfterReminder();if(!alive.current)return;setNotes('');setDue('');setSource('');success();setAdding(false);try{await refresh();if(alive.current)setNotice(savedSvc.pending?'No signal. Saved on this phone; it sends when you’re back in range.':'Service saved.');}catch{if(alive.current)setNotice('Service saved. The history could not refresh; use Refresh service history to load it.');}}catch(e){if(alive.current)setNotice(errorText(e));}finally{mutation.current=false;if(alive.current)setBusy(false);}}const now=bike?.engine_hours??null,dueList=upNext(plan,events,now),loggedAny=events.some(e=>e.engine_hours!=null||e.next_due_hours!=null);
 // Coming up: what is due soon. With nothing logged BAK has no idea when a job was last done, so it asks for that instead of guessing.
 // "Log it" on a Coming up row prefills the form the same way the schedule rows do; the schedule then skips these jobs.
 const logPlanItem=(item:PlanItem)=>{if(!bike)return;const h=bike.engine_hours;setCategory(item.category);setDate(new Date().toISOString().slice(0,10));setHours(h!=null?String(h):'');setDue(h!=null?String(Math.round((h+item.every_hours)*10)/10):'');setSource(`Maker’s schedule · every ${item.every_hours} h`);setReminderOpen(true);setAdding(true);};
 const planFor=(category:string)=>plan?.find(i=>i.category.toLowerCase()===category.toLowerCase());
 const due0=dueList.length?dueList.map(({key,category,left,at})=>{const item=planFor(category);const when=left===null?`at ${at} hours`:left<=0?'due now':`in ${Number.isInteger(left)?left:left.toFixed(1)} hours`;return <View key={key} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:58}}><View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:16.5,fontWeight:'600'}}>{category}</Text><Text style={{color:left!==null&&left<=0?'#f0b4bd':'#9aa2ae',fontSize:13}}>{when.charAt(0).toUpperCase()+when.slice(1)}</Text></View>{item&&<RaisedButton title="Log it" label={`Log ${category}`} onPress={()=>logPlanItem(item)}/>}</View>;}):bike?<Copy>{loggedAny?'Nothing due in the next 10 hours.':'Log your last oil change, filter or top end and BAK works out what’s next.'}</Copy>:null;
 // Save rides in the page footer, above the tab bar and the keyboard, so the long form never hides its own button.
 const saveFooter=adding?<View style={{padding:12}}><Button disabled={busy||!bike} title={busy?'Saving…':'Save service'} onPress={()=>void save()}/></View>:undefined;
 return <Page title="Service log" back={pageBack} footer={saveFooter} footerForAction><BikeSelect/><Notice text={notice}/>
 {adding?<Card><FormHead title="Log service" onCancel={()=>setAdding(false)}/>
  <Text style={{color:'#adb5c1',fontSize:12.5,fontWeight:'600'}}>What did you do?</Text>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{SERVICE_QUICK.map(q=><PickChip key={q} label={q} on={category===q} disabled={busy} onPress={()=>setCategory(q)}/>)}</View>
  <Field editable={!busy} label="Or type it" value={SERVICE_QUICK.includes(category)?'':category} placeholder="e.g. Clutch plates" onChangeText={v=>setCategory(v)}/>
  <Field editable={!busy} label="Hours" value={hours} onChangeText={setHours} keyboardType="decimal-pad"/>
  <DateField disabled={busy} label="Date" value={date} onChange={setDate} years={[new Date().getFullYear()-5,new Date().getFullYear()]} quick={recentDays()}/>
  <Field editable={!busy} label="Notes (optional)" value={notes} onChangeText={setNotes} multiline/>
  <Disclosure title="Remind me when it's due next" open={reminderOpen} onToggle={setReminderOpen}><Field editable={!busy} label="Next due at hours" value={due} onChangeText={setDue} keyboardType="decimal-pad"/><Field editable={!busy} label="Why that interval (optional)" placeholder="Your own rule, race schedule, dealer advice…" value={source} onChangeText={setSource}/><Text style={{color:colors.muted,fontSize:13,lineHeight:18}}>BAK sends a notification when it’s within 3 hours or overdue. Turn it off in Account › Notifications.</Text></Disclosure>
 </Card>:<StartRow icon="oil" title="Log service" detail="What you did and at how many hours" onPress={()=>setAdding(true)}/>}
 {due0&&<Card><Eyebrow>COMING UP</Eyebrow>{Array.isArray(due0)?<Raised radius={18}><View style={{paddingHorizontal:16}}>{due0.map((row,i)=><View key={row.key} style={{borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.09)'}}>{row}</View>)}</View></Raised>:due0}</Card>}
 {bike&&!adding&&<ServicePlanCard bike={bike} plan={plan} events={events} skip={new Set(dueList.map(d=>d.category.toLowerCase()))} onLog={logPlanItem}/>}
 <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:4}}><Copy strong>History</Copy><View style={{flexDirection:'row',alignItems:'center',gap:18}}>{!!bike&&events.length>0&&<LinkAction title="Export" arrow={false} onPress={()=>{const made=new Date().toISOString(),label=bikeLabel(bike);void shareCsv(logFileName('service',label,made),serviceLogCsv(label,events,made),'Service history').catch(e=>setNotice(errorText(e)));}}/>}<Pressable accessibilityRole="button" accessibilityLabel="Refresh" disabled={busy||!bike} hitSlop={8} onPress={()=>void refresh().catch(e=>setNotice(errorText(e)))}><Icon name="refresh" size={20} color="#b2b9c4"/></Pressable></View></View>
 {events.length===0&&<Copy>Nothing logged yet. Log your first oil change or filter and BAK can tell you what's due.</Copy>}
 <TileGrid>{events.map(e=><ServiceRow key={e.id} e={e} hoursNow={bike?.engine_hours??null} onDelete={()=>Alert.alert('Delete service entry?','This entry will be permanently removed.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void api(`/api/services?id=${e.id}`,'DELETE').then(refresh).catch(err=>setNotice(errorText(err)))}])}/>)}</TileGrid>
 <LinkAction title="Guided jobs for this bike" onPress={openWorkshop}/>
</Page>}
const calculators={ 'Final-drive ratio':{labels:['Front sprocket teeth','Rear sprocket teeth'],calc:(n:number[])=>`${finalDrive(n[0],n[1]).toFixed(3)} : 1`},'Gearing change':{labels:['Old front teeth','Old rear teeth','New front teeth','New rear teeth'],calc:(n:number[])=>`${gearingChange(n[0],n[1],n[2],n[3]).toFixed(2)}% ratio change`},'Sag percentage':{labels:['Fully extended measurement (mm)','Loaded measurement (mm)','Wheel travel (mm)'],calc:(n:number[])=>`${sagPercent(n[0],n[1],n[2]).toFixed(2)}% sag`},'Speed versus RPM':{labels:['Engine RPM','Primary reduction','Selected gear ratio','Front sprocket teeth','Rear sprocket teeth','Tire circumference (inches)'],calc:(n:number[])=>`${(speedKmh(n[0],n[1],n[2],n[3],n[4],n[5]*25.4)/1.609344).toFixed(1)} mph (theoretical)`},'Displacement':{labels:['Bore (mm)','Stroke (mm)','Cylinder count'],calc:(n:number[])=>`${displacementCc(n[0],n[1],n[2]).toFixed(2)} cc`},'Spring rate':{labels:['Spring rate (lb/in)'],calc:(n:number[])=>`${springRateNmm(n[0]).toFixed(3)} N/mm`},'Compression ratio':{labels:['Swept volume (cc)','Clearance volume (cc)'],calc:(n:number[])=>`${compressionRatio(n[0],n[1]).toFixed(2)} : 1`},...Object.fromEntries(ENGINE_CALCULATORS.map(c=>[c.title,{labels:c.fields.map(([,l])=>l),calc:(n:number[])=>c.run(Object.fromEntries(c.fields.map(([k],i)=>[k,n[i]])))}]))} as Record<string,{labels:string[];calc:(n:number[])=>string}>;
const OPTIONAL_INPUT=/optional|\(%\)|0 if flush|or 0|500 if unsure|0 for a four-stroke/;
function Setup({navigation,route}:BottomTabScreenProps<Tabs,'Setup'>){const{bike}=useContext(Ctx);const[name,setName]=useState<keyof typeof calculators>('Final-drive ratio'),[values,setValues]=useState<string[]>([]),[result,setResult]=useState('');const c=calculators[name];return <Page title="Setup log" back={usePageBack()}><BikeSelect/><ShortcutTrackReport token={route.params?.reportToken}/><SetupLogCard bike={bike} prefill={route.params?.noteToken?{text:route.params.note??'',token:route.params.noteToken}:undefined} onAsk={context=>{if(bike)navigation.navigate('Ask BAK',{mode:'setup',context,contextToken:randomUUID(),contextBikeId:bike.id});}}/><TileGrid>{bike&&<Tile icon="pulse" title="Not sure what to change?" detail="Tell Ask BAK what the bike is doing. It knows what every clicker, spring and setting does." onPress={()=>navigation.navigate('Ask BAK',{mode:'setup',context:'',contextToken:randomUUID(),contextBikeId:bike.id})}/>}<Tile icon="notes" title="Know-how" detail="What each clicker and setting does, softer vs stiffer" onPress={()=>navigation.navigate('Learn')}/></TileGrid><Disclosure title="Calculators: gearing, chain, sag, air, engine"><Copy>Use measured inputs. A calculated result is not a safe setting on its own.</Copy><Select label="Calculator" value={name} options={opts(Object.keys(calculators))} onChange={v=>{setName(v as keyof typeof calculators);setValues([]);setResult('');}}/>{c.labels.map((label,i)=><Field key={label} label={label} value={values[i]??''} onChangeText={v=>setValues(old=>{const next=[...old];next[i]=v;return next;})} keyboardType={/\(-2\)/.test(label)?'numbers-and-punctuation':'decimal-pad'}/>)}<Button title="Calculate" onPress={()=>{try{if(c.labels.some((l,i)=>!values[i]?.trim()&&!OPTIONAL_INPUT.test(l)))throw new Error('Enter every input.');setResult(c.calc(c.labels.map((_,i)=>values[i]?.trim()?Number(values[i]):NaN)));}catch(e){setResult(errorText(e));}}}/><Notice text={result}/></Disclosure></Page>}
/** "Log how the track rode" from Siri or Shortcuts: the How did it ride? card at the top of the setup log, for today's race or
 *  practice track when one is running. Each link opens it once. */
function ShortcutTrackReport({token}:{token?:string}){const{session}=useContext(Ctx);const[open,setOpen]=useState<string|null>(null);
 useEffect(()=>{if(token&&!usedLinkTokens.has(token)){usedLinkTokens.add(token);setOpen(token);}},[token]);
 if(!open)return null;const race=readRaceDay(session.user.id);
 return <TrackReportCard key={open} track={race?.track||undefined} showOthers onClose={()=>setOpen(null)}/>;}
/** Know-how: the plain-language setup guide for riders learning what each adjuster does (the same knowledge Ask BAK uses). */
function Learn({navigation}:BottomTabScreenProps<Tabs,'Learn'>){const{bike}=useContext(Ctx);const back=usePageBack();return <Page title="Know-how" back={back}><Copy>New to setup? Start here. What each clicker, spring and setting does, what softer or stiffer feels like, and where to start for what you feel. Your own bike’s numbers are in Specs.</Copy><SetupGuideCard bike={bike} onAsk={bike?context=>navigation.navigate('Ask BAK',{mode:'setup',context,contextToken:randomUUID(),contextBikeId:bike.id}):undefined}/></Page>;}
/** Where to Ride: tracks and riding areas. "Ride here today" starts a practice day there and goes Home to Ride Day. */
function Ride({navigation,route}:BottomTabScreenProps<Tabs,'Ride'>){const{session,bike}=useContext(Ctx);const{race,start}=useRaceDay(session.user.id);
 const rideToday=(name:string)=>{const go=()=>{start(name,undefined,true,'practice');navigation.navigate('Home');};
  if(race.on&&race.track&&race.track!==name)Alert.alert('Ride here today?',`This ends your ${race.kind==='practice'?'practice':'race'} day at ${race.track} and starts one at ${name}.`,[{text:'Cancel',style:'cancel'},{text:'Ride here',onPress:go}]);else go();};
 return <Page title=""><WhereToRide key={route.params?.token??'list'} initialId={route.params?.id} initialMap={!!route.params?.map} onClose={usePageBack()?.onPress} onRideToday={rideToday} onAsk={text=>{if(bike)navigation.navigate('Ask BAK',{mode:'ask',prompt:text,promptToken:randomUUID()});else navigation.navigate('Ask BAK');}}/></Page>;}
function Specs(){const{bike}=useContext(Ctx);return <SpecsForBike key={bikeScope(bike)}/>;}
const PARTS_TABS:[PartsTab,string][]=[['find','Find'],['specs','Specs'],['diagrams','Diagrams'],['list','My list']];
/** Parts: one page for everything about the bike's parts. Find (search and browse), Specs, Diagrams (the factory parts lists) and the rider's saved list. */
function SpecsForBike(){const{bike,session}=useContext(Ctx);const nav=navRef,back=usePageBack();const [offerOn,setOfferOn]=useProgress(session.user.id,'parts-offer',true);
 const [tab,setTab]=useState<PartsTab>(()=>takePartsTab()||'find');
 useEffect(()=>onPartsTab(t=>{takePartsTab();setTab(t);}),[]);
 return <Page title="Parts" back={back}><BikeSelect/>
  <View accessibilityRole="tablist" style={{flexDirection:'row',gap:22,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.line}}>
   {PARTS_TABS.map(([key,label])=>{const on=tab===key;return <Pressable key={key} haptic="select" accessibilityRole="tab" accessibilityState={{selected:on}} onPress={()=>setTab(key)} hitSlop={6} style={{paddingVertical:10,borderBottomWidth:3,borderBottomColor:on?colors.accent:'transparent',marginBottom:-StyleSheet.hairlineWidth}}>
    <Text style={{color:on?colors.text:'#8b93a0',fontSize:15.5,fontWeight:'700'}}>{label}</Text></Pressable>;})}
  </View>
  {tab==='find'&&<FindPartCard bike={bike} offerOn={offerOn} setOfferOn={v=>{setOfferOn(v);}}/>}
  {tab==='specs'&&<SpecsView bike={bike} onGarage={()=>{if(nav.isReady())nav.navigate('Garage' as never);}}/>}
  {tab==='diagrams'&&<PartsCatalogCard bike={bike}/>}
  {tab==='list'&&<MyPartsList bike={bike}/>}
 </Page>}
/** While Ask BAK works (usually 20-40 s): what it is doing and how long it has been, so a long answer never looks stuck. */
/** BAK MX's own legal and support pages. A build setting may only point somewhere on bakmx.com, so a value copied from
 *  another app (BAK Tech EMOTO is a separate product and subscription) can never send riders to the wrong support page. */
const mxPage=(env:string|undefined,page:'privacy'|'terms'|'support')=>env&&/^https:\/\/(www\.)?bakmx\.com\//.test(env)?env:`https://bakmx.com/${page}`;
/** Optional VIN: checks the picked year (and maker where the code is well known) against the frame. Stays on the rider's bike record; never sent to the AI. */
function VinField({value,onChange,bike,disabled}:{value:string;onChange:(v:string)=>void;bike:{manufacturer:string;model_year:number};disabled?:boolean}){const check=checkVin(value,bike);return <View style={{gap:4}}><Field editable={!disabled} label="VIN (optional)" placeholder="17 characters, on the steering head" autoCapitalize="characters" autoCorrect={false} maxLength={20} value={value} onChangeText={v=>onChange(cleanVin(v))}/>{check&&<Text style={{color:check.level==='ok'?'#9fd3ae':check.level==='check'?'#e9c77b':'#f0b4bd',fontSize:13,lineHeight:18}}>{check.text}</Text>}</View>;}
const SERVICE_QUICK=['Engine oil','Oil filter','Air filter','Spark plug','Valve check','Top end','Fork service','Shock service','Chain & sprockets','Brake pads','Coolant','Clutch'];
/** The maker's own service schedule for this exact bike, as reminders: what's due next by the hours on the bike. */
function ServicePlanCard({bike,plan,events,skip,onLog}:{bike:Bike;plan:PlanItem[]|null;events:ServiceEvent[];skip?:Set<string>;onLog:(item:PlanItem)=>void}){
 const [open,setOpen]=useState(false);
 if(!plan||!plan.length)return null;
 const h=bike.engine_hours;
 // Where each job stands: hours since it was last logged, against the maker's interval. Never logged means no due state.
 // Jobs already listed under Coming up are left out, so each job shows once.
 const rows=serviceDueRows(plan,events,h).filter(r=>!skip?.has(r.item.category.toLowerCase()));
 if(!rows.length)return null;
 const shown=open?rows:rows.slice(0,4);
 return <Card>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Eyebrow>{bike.manufacturer}’S SCHEDULE FOR THIS BIKE</Eyebrow></View>
  <Text style={{color:colors.muted,fontSize:14,lineHeight:20}}>From the owner’s manual service table{skip?.size?', after what’s coming up':''}. {h==null?'Add the hours on the bike in Garage to see what’s due.':'Log a job and BAK sets the next one from the maker’s interval.'}</Text>
  <Raised radius={18}><View style={{paddingHorizontal:16}}>
  {shown.map(({item,last,left},i)=><View key={item.category} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:58,borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.09)'}}>
   <View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:16.5,fontWeight:'600'}}>{item.category}</Text><Text style={{color:left!=null&&left<=0?'#ef9aa1':'#9aa2ae',fontSize:13}}>{dueLine({item,last,left})}</Text></View>
   <RaisedButton title="Log it" label={`Log ${item.category}`} onPress={()=>onLog(item)}/>
  </View>)}
  </View></Raised>
  {rows.length>4&&<Pressable accessibilityRole="button" onPress={()=>setOpen(!open)} hitSlop={6}><Text style={{color:'#b2b9c4',fontSize:14,fontWeight:'600'}}>{open?'Show fewer':`Show all ${rows.length}`}</Text></Pressable>}
 </Card>;
}
function ServiceRow({e,hoursNow,onDelete}:{e:ServiceEvent;hoursNow:number|null;onDelete:()=>void}){const [open,setOpen]=useState(false);const d=e.performed_at.slice(0,10);
 return <View><Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setOpen(!open)} style={{paddingVertical:13,minHeight:56,flexDirection:'row',alignItems:'center',gap:12}}>
  <View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:16,fontWeight:'600'}}>{e.category}</Text><Text style={{color:'#adb5c1',fontSize:13}}>{formatValue(d,false)||d} · {e.engine_hours??'?'} h{e.next_due_hours!==null?` · next at ${e.next_due_hours} h`:''}{isLocal(e.id)?' · waiting for signal':''}</Text></View>
  <Icon name={open?'chevronDown':'chevronRight'} size={17} color="#7d8593"/></Pressable>
  {open&&<View style={{gap:6,paddingBottom:12}}><Copy>{e.notes||'No notes.'}</Copy>{e.next_due_hours!==null&&<Copy>Next at {e.next_due_hours} h{hoursNow!==null?` · ${Math.max(0,e.next_due_hours-hoursNow).toFixed(1)} h to go`:''}{intervalWords(e.interval_source)?` · ${intervalWords(e.interval_source)}`:''}</Copy>}{!isLocal(e.id)&&<LinkAction muted arrow={false} title="Delete entry" onPress={onDelete}/>}</View>}
 </View>;}
function WorkingLine({fast=false}:{fast?:boolean}){const [t,setT]=useState(0);useEffect(()=>{const id=setInterval(()=>setT(x=>x+1),1000);return()=>clearInterval(id);},[]);const stage=fast?(t<3?'Race mode · reading your setup':'Race mode · writing the fix'):t<6?'Reading your build sheet':t<14?'Checking the manual and known issues for your bike':t<45?'Writing your answer':'Still writing. Long answers can take up to a minute';return <Text accessibilityLiveRegion="polite" style={{color:'#b2b9c4',fontSize:12.5,paddingLeft:2}}>{stage}… {t}s</Text>;}
/** Account › Preferences: how BAK answers (saved to the account, used on every question) and how this phone feels. */
type Prefs={units:'us'|'metric';answer_length:'quick'|'full';tone:'straight'|'encouraging'};
const PREF_DEFAULTS:Prefs={units:'us',answer_length:'full',tone:'straight'};
function PreferencesCard({bare=false}:{bare?:boolean}){
 const {session}=useContext(Ctx),uid=session.user.id;
 const [prefs,setPrefs]=useState<Prefs|null>(null),[notice,setNotice]=useState(''),[haptics,setHaptics]=useState(()=>readProgress(uid,'haptics',true)),[still,setStill]=useState(()=>readProgress(uid,'reduce-motion',false));
 // The server answers with these when nothing is saved; the app uses them too, so a choice always shows.
 useEffect(()=>{api<Partial<Prefs>>('/api/preferences').then(p=>setPrefs({...PREF_DEFAULTS,...p})).catch(e=>setNotice(errorText(e)));},[]);
 async function save(next:Partial<Prefs>){if(!prefs)return;const merged={...prefs,...next};setPrefs(merged);setNotice('');try{setPrefs({...PREF_DEFAULTS,...await api<Partial<Prefs>>('/api/preferences','PUT',merged)});}catch(e){setPrefs(prefs);setNotice(errorText(e));}}
 const seg=<K extends keyof Prefs>(label:string,key:K,items:[Prefs[K],string][])=><Segmented label={label} value={prefs?.[key] as string|undefined} disabled={!prefs} items={items.map(([v,t])=>({value:String(v),label:t}))} onChange={v=>void save({[key]:v} as Partial<Prefs>)}/>;
 const sw=(title:string,detail:string,value:boolean,onChange:(v:boolean)=>void)=><View style={{flexDirection:'row',alignItems:'center',gap:12}}><View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'600'}}>{title}</Text><Text style={{color:colors.muted,fontSize:13}}>{detail}</Text></View><Switch value={value} onValueChange={onChange} accessibilityLabel={title}/></View>;
 const Wrap=bare?View:Card;
 return <Wrap style={bare?{gap:14}:undefined}>{!bare&&<Eyebrow>PREFERENCES</Eyebrow>}
  {!prefs&&!notice&&<ActivityIndicator color={colors.accent}/>}
  {prefs&&<>
   {seg('Units in BAK’s answers','units',[['us','lb · psi · in'],['metric','kg · bar · mm']])}
   {seg('Answer length','answer_length',[['quick','Quick'],['full','Full']])}
   <Text style={{color:colors.muted,fontSize:13,marginTop:-4}}>{prefs.answer_length==='quick'?'The fix and the number first, the why in a line.':'The fix, why it works, the trade-offs and what to try next.'}</Text>
   {seg('How BAK talks','tone',[['straight','Straight shooter'],['encouraging','Encouraging']])}
  </>}
  <Notice text={notice}/>
  <View style={{height:4}}/>
  {sw('Vibration','A light tap when you press things',haptics,v=>{setHaptics(v);setHapticsEnabled(v);try{writeProgress(uid,'haptics',v);}catch{}})}
  {sw('Reduce motion','Fewer animations and pulses',still,v=>{setStill(v);motion.chosen=v;try{writeProgress(uid,'reduce-motion',v);}catch{}})}
 </Wrap>;
}
/** Account › App colour: follow the selected bike's maker colour, or keep BAK blue everywhere. */
function AppColorCard({bare=false}:{bare?:boolean}){
 const {bike,colorMode,setColorMode}=useContext(Ctx);
 const own=themeFor(bike?.manufacturer,'bike'),bak=allThemes()[0];
 const option=(mode:ThemeMode,title:string,detail:string,swatch:string)=>{const on=colorMode===mode;return <Pressable key={mode} haptic="select" accessibilityRole="radio" accessibilityState={{selected:on}} onPress={()=>setColorMode(mode)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10,opacity:pressed?0.7:1})}>
  <View style={{width:26,height:26,borderRadius:13,backgroundColor:swatch,borderWidth:2,borderColor:on?'#ffffff':'transparent'}}/>
  <View style={{flex:1,gap:2}}><Text style={{color:colors.text,fontSize:15.5,fontWeight:on?'800':'600'}}>{title}</Text><Text style={{color:colors.muted,fontSize:13}}>{detail}</Text></View>
  {on&&<Icon name="check" size={18} color={colors.accent}/>}
 </Pressable>;};
 const Wrap=bare?View:Card;
 return <Wrap>{!bare&&<Eyebrow>APP COLOR</Eyebrow>}
  {option('bike','Match my bike',bike?(own.key==='bak'?'This bike uses BAK blue':`${own.label} for your ${bike.manufacturer}. Changes when you switch bikes.`):'Follows the bike you have selected',own.deep)}
  {option('bak','BAK blue','The same blue on every bike',bak.deep)}
 </Wrap>;
}
function Account(){const{session,bike,colorMode}=useContext(Ctx),plan=usePlanSummary(),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState('');async function task(action:()=>Promise<unknown>,success?:string){setBusy(true);try{await action();if(success)setNotice(success);}catch(e){if((e as {userCancelled?:boolean}).userCancelled)setNotice('Purchase cancelled.');else setNotice(errorText(e));}finally{setBusy(false);}}async function exportData(){const data=await api('/api/account/export');const file=new File(Paths.cache,'bakmx-account-export.json');try{file.create({overwrite:true});file.write(JSON.stringify({account:data,device_local_progress:exportProgress(session.user.id)},null,2));if(!await Sharing.isAvailableAsync())throw new Error('File sharing is unavailable on this device.');await Sharing.shareAsync(file.uri,{mimeType:'application/json',UTI:'public.json'});}finally{if(file.exists)file.delete();}}const [page,setPage]=useState<AccPage>(''),insets=useSafeAreaInsets();
 useEffect(()=>{const p=takeAccountPage();if(p)setPage(p as AccPage);return onAccountPage(q=>{takeAccountPage();setPage(q as AccPage);});},[]);
 const go=(to:string)=>{if(navRef.isReady())navRef.navigate(to as never);};
 const pro=plan.usage?.tier==='pro';

 const titles:Record<Exclude<AccPage,''>,string>={plan:'Ask BAK plan',invite:'Invite a friend',prefs:'Preferences',learned:'What BAK knows about you',notify:'Notifications',safety:'Ride safety contacts',feedback:'Send feedback',legal:'Your data and legal',signin:'Email and password',delete:'Delete account'};
 return <Page title="Account"><Notice text={notice}/><ProfileCard/>
 {/* Grouped like a phone's own settings: a few short groups, one row per topic, each opening its own page. */}
 {plan.usage&&!pro&&<AccountGroup><AccountRow title="Go Pro" value="Unlimited questions" onPress={()=>go('Pro')}/></AccountGroup>}
 <AccountGroup title="Membership">
  <AccountRow title="Ask BAK plan" value={pro?'Pro':plan.usage?.tier==='premium'?'Premium':plan.usage?'Free':''} onPress={()=>setPage('plan')}/>
  <AccountRow title="Invite a friend" value="Earn free months" onPress={()=>setPage('invite')}/>
 </AccountGroup>
 <AccountGroup title="Settings">
  <AccountRow title="Preferences" value={colorMode==='bak'?'Units, BAK blue':'Units, bike color'} onPress={()=>setPage('prefs')}/>
  <AccountRow title="What BAK knows about you" onPress={()=>setPage('learned')}/>
  <AccountRow title="Notifications" onPress={()=>setPage('notify')}/>
  <AccountRow title="Ride safety contacts" onPress={()=>setPage('safety')}/>
  {Platform.OS==='android'&&<AndroidWidgetRow/>}
 </AccountGroup>
 <AccountGroup title="Help">
  <AccountRow title="How BAK works" onPress={()=>go('Help')}/>
  <AccountRow title="Supported bikes" onPress={()=>go('Bikes')}/>
  <AccountRow title="Send feedback" onPress={()=>setPage('feedback')}/>
 </AccountGroup>
 <AccountGroup title="Account">
  <AccountRow title="Email and password" value={session.user.email??''} onPress={()=>setPage('signin')}/>
  <AccountRow title="Your data and legal" onPress={()=>setPage('legal')}/>
 </AccountGroup>
 <AccountGroup><AccountRow title="Sign out" plain onPress={()=>{if(!busy)void task(async()=>{await unregisterPush();await endShareOnSignOut();const r=await supabase!.auth.signOut();if(r.error)throw r.error;});}}/></AccountGroup>
 <Pressable accessibilityRole="button" onPress={()=>setPage('delete')} hitSlop={10} style={{alignSelf:'center',paddingVertical:6}}><Text style={{color:'#8b93a0',fontSize:13.5}}>Delete account</Text></Pressable>
 {/* Which build a rider is on, for support: "BAK MX 1.0.14 (209)". */}
 {!!Application.nativeApplicationVersion&&<Text selectable accessibilityLabel={`BAK MX version ${Application.nativeApplicationVersion}, build ${Application.nativeBuildVersion??''}`} style={{alignSelf:'center',color:'#6f7783',fontSize:12.5,paddingBottom:4}}>BAK MX {Application.nativeApplicationVersion}{Application.nativeBuildVersion?` (${Application.nativeBuildVersion})`:''}</Text>}
 <PageSheet visible={!!page} animationType="slide" onRequestClose={()=>setPage('')}>
  <View style={{flex:1,backgroundColor:colors.bg,paddingTop:18}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:22,paddingBottom:8}}>
    <View style={{gap:7,flex:1}}><Text accessibilityRole="header" numberOfLines={1} style={{color:colors.text,fontSize:21,...DISPLAY,letterSpacing:0}}>{page?titles[page]:''}</Text><View style={{flexDirection:'row',gap:4}}><MetalMark width={26}/><MetalMark width={8} dim/></View></View>
    <Pressable accessibilityRole="button" onPress={()=>setPage('')} hitSlop={10}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>Done</Text></Pressable>
   </View>
   <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{paddingHorizontal:22,paddingTop:12,paddingBottom:insets.bottom+36,gap:16}}>
    <Notice text={notice}/>
    {page==='plan'&&<PlansCard bare onPro={()=>{setPage('');go('Pro');}}/>}
    {page==='invite'&&<InviteCard name={readProgress<string>(session.user.id,'rider-name','')}/>}
    {page==='prefs'&&<><Text accessibilityRole="header" style={{color:'#8b93a0',fontSize:12.5,...LABEL,letterSpacing:0.6}}>App color</Text><AppColorCard bare/><View style={{height:StyleSheet.hairlineWidth,backgroundColor:'#2a2f39',marginVertical:4}}/><PreferencesCard bare/></>}
    {page==='notify'&&<NotificationsCard/>}
    {page==='safety'&&<SafetyContactsCard/>}
    {page==='learned'&&<LearnedCard/>}
    {page==='feedback'&&<FeedbackCard bike={bike} bare/>}
    {page==='legal'&&<TileGrid><Tile icon="export" title="Export my data" detail="A copy of your Garage, chats and logs" onPress={()=>{if(!busy)void task(exportData);}}/>{([['Privacy policy',mxPage(process.env.EXPO_PUBLIC_PRIVACY_URL,'privacy'),'verified'],['Terms of service',mxPage(process.env.EXPO_PUBLIC_TERMS_URL,'terms'),'document'],['Contact support',mxPage(process.env.EXPO_PUBLIC_SUPPORT_URL,'support'),'mail']] as [string,string|undefined,IconName][]).map(([label,url,icon])=><Tile key={label} icon={icon} title={label} detail={label==='Contact support'?'Questions, bugs, billing':'Opens in your browser'} onPress={()=>url?void Linking.openURL(url).catch(e=>setNotice(errorText(e))):setNotice(`${label} is not configured in this build.`)}/>)}{SOCIAL_LINKS.map(s=><Tile key={s.label} icon="share" title={s.label} detail={s.detail} onPress={()=>void Linking.openURL(s.url).catch(e=>setNotice(errorText(e)))}/>)}</TileGrid>}
    {page==='signin'&&<SignInCard email={session.user.email??''}/>}
    {page==='delete'&&<><Copy>Deletion removes your Garage, conversations and service history. {Platform.OS==='android'?'Cancel your subscription in Google Play before deleting your account.':'Cancel your subscription in the App Store before deleting your account.'}</Copy><Field label="Type DELETE to confirm" placeholder="DELETE" autoCapitalize="characters" value={confirm} onChangeText={setConfirm}/><Button secondary disabled={busy||confirm!=='DELETE'} title="Permanently delete account" onPress={()=>Alert.alert('Permanently delete account?','This action cannot be undone. Export your data first if you need a copy.',[{text:'Cancel',style:'cancel'},{text:'Delete account',style:'destructive',onPress:()=>void task(async()=>{await api('/api/account','DELETE',{confirmation:'DELETE'});await endShareOnSignOut();clearProgress(session.user.id);await supabase!.auth.signOut({scope:'local'});})}])}/></>}
   </ScrollView>
  </View>
 </PageSheet></Page>}
/** Talk to BAK as its own sheet, opened from the chat box. Changes it proposes use the same confirm cards as typed chat. */
function TalkSheet({visible,onClose,bike,ownerId,host,onSaved,job}:{visible:boolean;onClose:()=>void;bike?:Bike;ownerId:string;host:AppActionHost;onSaved:()=>void;job?:React.ComponentProps<typeof VoiceProof>['job']}){
 const insets=useSafeAreaInsets();
 return <PageSheet visible={visible} animationType="slide" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:colors.bg,paddingTop:18}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:22,paddingBottom:8}}>
    <View style={{gap:7,flex:1}}><Text accessibilityRole="header" numberOfLines={1} style={{color:colors.text,fontSize:21,...DISPLAY,letterSpacing:0}}>Talk to BAK</Text><View style={{flexDirection:'row',gap:4}}><MetalMark width={26}/><MetalMark width={8} dim/></View></View>
    <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}><Text style={{color:colors.text,fontSize:15.5,fontWeight:'700'}}>Done</Text></Pressable>
   </View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:22,paddingTop:12,paddingBottom:insets.bottom+36,gap:16}}>
    {visible&&<VoiceProof bike={bike} ownerId={ownerId} job={job} applyChanges={bike?async response=>{const done=await applyResponseChanges(bike,response,host);onSaved();return done;}:undefined} renderChanges={(response,messageId)=>bike?<View style={{gap:12}}><GarageUpdatesCard bike={bike} updates={response.garage_updates} onSaved={onSaved}/><AppActionsCard ownerId={ownerId} messageId={messageId} actions={response.app_actions} host={host}/></View>:null}/>}
   </ScrollView>
  </View>
 </PageSheet>;
}
type AccPage=''|'plan'|'invite'|'prefs'|'learned'|'notify'|'safety'|'feedback'|'legal'|'signin'|'delete';
/** One short group of Account rows on a raised panel, with a quiet label over it. */
function AccountGroup({title,children}:{title?:string;children:React.ReactNode}){
 const rows=React.Children.toArray(children).filter(Boolean);
 return <View style={{gap:9}}>{!!title&&<Text accessibilityRole="header" style={{color:'#8b93a0',fontSize:12.5,...LABEL,letterSpacing:0.6,paddingLeft:4}}>{title}</Text>}
  <Raised radius={18}><View style={{paddingHorizontal:16}}>{rows.map((r,i)=><View key={i} style={{borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:'rgba(255,255,255,0.09)'}}>{r}</View>)}</View></Raised></View>;
}

/** An Account row that opens a screen, drawn like the folding Section rows around it. */
/** Android: puts the "Your bike" widget on the home screen in one tap (the phone asks the rider to confirm). */
function AndroidWidgetRow(){
 const [note,setNote]=useState('');
 const add=()=>{try{const {requestPinWidget}=require('react-native-android-widget') as typeof import('react-native-android-widget');
  void requestPinWidget({widgetName:'BakBike'}).then(ok=>setNote(ok?'Your phone asks to place it: tap Add. If nothing pops up, long-press an empty spot on the home screen, tap Widgets, then find BAK MX.':'This home screen can’t add widgets from an app. Long-press an empty spot on the home screen, tap Widgets, then find BAK MX.')).catch(()=>setNote('Long-press an empty spot on the home screen, tap Widgets, then find BAK MX.'));}catch{setNote('Long-press an empty spot on the home screen, tap Widgets, then find BAK MX.');}};
 return <View style={{gap:6}}>
  <AccountRow title="Home screen widget" onPress={add}/>
  {note?<Text style={{color:colors.muted,fontSize:13,lineHeight:18,paddingHorizontal:4}}>{note}</Text>:null}
  {/* Sample preview builds only: draw the widgets here so they can be checked without a home screen. */}
  {process.env.EXPO_PUBLIC_SAMPLE_BUILD==='1'&&<AndroidWidgetPreviews/>}
 </View>;
}
function AndroidWidgetPreviews(){
 const {WidgetPreview}=require('react-native-android-widget') as typeof import('react-native-android-widget');
 const {renderAndroidWidget}=require('./widgets/androidWidgetTask') as typeof import('./widgets/androidWidgetTask');
 return <View style={{gap:10}}>
  <WidgetPreview renderWidget={()=>renderAndroidWidget('BakBike',320)} width={320} height={150}/>
  <View style={{flexDirection:'row',gap:10}}>
   <WidgetPreview renderWidget={()=>renderAndroidWidget('BakBike',150)} width={150} height={150}/>
   <WidgetPreview renderWidget={()=>renderAndroidWidget('BakNextEvent',150)} width={150} height={150}/>
  </View>
 </View>;
}
function AccountRow({title,value,onPress,plain=false}:{title:string;value?:string;onPress:()=>void;plain?:boolean}){
 return <Pressable haptic="select" accessibilityRole="button" accessibilityLabel={value?`${title}, ${value}`:title} onPress={onPress} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,minHeight:54,opacity:pressed?0.6:1})}>
  <Text style={{color:colors.text,fontSize:16.5,fontWeight:'600',flexShrink:0}}>{title}</Text>
  <Text numberOfLines={1} style={{flex:1,textAlign:'right',color:'#9aa2ae',fontSize:14.5}}>{value??''}</Text>
  {!plain&&<Icon name="chevronRight" size={16} color="#8f97a4"/>}
 </Pressable>;
}
/** Account › How BAK works: the shared rider's guide (shared/how-bak-works.ts), the same words the website and Ask BAK use. */
function HowBakWorks({navigation}:BottomTabScreenProps<Tabs,'Help'>){
 const pageBack=usePageBack();
 return <Page title="How BAK works" back={pageBack}><Copy>Short and plain. Skim it in a minute.</Copy>
  {HOW_BAK_WORKS.map(s=><View key={s.id} style={{gap:4,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#2a2f39'}} accessibilityRole="summary" accessibilityLabel={`${s.title}. ${s.lines.join(' ')}`}>
   <Text style={{color:colors.text,fontSize:16.5,fontWeight:'800'}}>{s.title}</Text>
   {s.lines.map((l,i)=><Text key={i} style={{color:'#c9cfd9',fontSize:14.5,lineHeight:21}}>{l}</Text>)}
  </View>)}
  <Text style={{color:colors.text,fontSize:15,fontWeight:'700',paddingTop:6}}>{HOW_BAK_WORKS_CLOSING}</Text>
  <Button title="Ask BAK" onPress={()=>navigation.navigate('Ask BAK')}/>
  <Button secondary title="Take the 30-second tour" onPress={startTour}/>
  {/* The full guide: every screen and setting, the same words Ask BAK answers from (shared/app-guide.ts). */}
  <Disclosure title="Full guide: every screen and setting">
   {APP_GUIDE.map(e=><View key={e.screen} style={{gap:4,paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#2a2f39'}}>
    <Text style={{color:colors.text,fontSize:15.5,fontWeight:'800'}}>{e.screen}</Text>
    <Text style={{color:'#8f97a4',fontSize:12.5}}>{e.path}</Text>
    <Text style={{color:'#c9cfd9',fontSize:14,lineHeight:20}}>{e.purpose}</Text>
    {e.how.map((l,i)=><Text key={i} style={{color:'#c9cfd9',fontSize:14,lineHeight:20}}>{l}</Text>)}
    {e.settings?.map(s=><Text key={s.name} style={{color:'#c9cfd9',fontSize:14,lineHeight:20}}><Text style={{color:colors.text,fontWeight:'700'}}>{s.name}: </Text>{s.what_it_does}{s.options?' '+s.options.map(o=>`${o.label}: ${o.effect}`).join(' · '):''}</Text>)}
   </View>)}
  </Disclosure>
 </Page>;
}

/** The clip a rider sent with a question, for tap-a-time-to-see-the-frame in BAK's answer. */
function clipOf(m?:Message){return m?.role==='user'&&m.media?.kind==='clip'&&m.photos?.length&&m.media.frames.length===m.photos.length?{times:m.media.frames,photos:m.photos}:null;}

/** "What are you showing BAK?" One tap so BAK knows what to look at; slow motion only for clips. */
function FocusChips({focus,onFocus,slowmo,onSlowmo,tracks,where,onWhere}:{focus:CoachFocus|null;onFocus:(f:CoachFocus|null)=>void;slowmo:boolean|null;onSlowmo:(v:boolean)=>void;tracks:string[];where:string|null;onWhere:(t:string|null)=>void}){
 const chip=(key:string,label:string,on:boolean,press:()=>void)=><Pressable key={key} accessibilityRole="button" accessibilityState={{selected:on}} onPress={press} hitSlop={4} style={({pressed})=>({paddingHorizontal:12,paddingVertical:6,borderRadius:15,borderWidth:1,borderColor:on?colors.accent:'#2f3540',backgroundColor:on?tint(0.16):'transparent',opacity:pressed?0.7:1})}><Text style={{color:on?'#ffffff':'#c9cfd9',fontSize:13,fontWeight:on?'700':'500'}}>{label}</Text></Pressable>;
 return <View style={{gap:6,paddingTop:6}}>
  <Text style={{color:'#7d8593',fontSize:12}}>What are you showing BAK?</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:6}}>
   {COACH_FOCUS.map(f=>chip(f.id,f.label,focus===f.id,()=>onFocus(focus===f.id?null:f.id)))}
   {slowmo!==null&&<View style={{width:1,backgroundColor:'#2f3540',marginHorizontal:4}}/>}
   {slowmo!==null&&chip('slowmo','Slow motion',slowmo,()=>onSlowmo(!slowmo))}
  </ScrollView>
  {tracks.length>0&&<><Text style={{color:'#7d8593',fontSize:12,paddingTop:2}}>Where was this? (or name the track in your message)</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:6}}>
   {tracks.map(t=>chip('t-'+t,t,where===t,()=>onWhere(where===t?null:t)))}
  </ScrollView></>}
 </View>;
}

/** Pick several (e.g. the other kinds of riding someone does): tap to turn each on or off. */
function MultiPick({label,options,value,onChange,disabled}:{label:string;options:string[];value:string[];onChange:(list:string[])=>void;disabled?:boolean}){
 return <View style={{gap:8,paddingVertical:4}}>
  <Text style={{color:'#adb5c1',fontSize:13,fontWeight:'600'}}>{label}</Text>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
   {options.map(o=>{const on=value.includes(o);return <PickChip key={o} label={o} on={on} disabled={disabled} onPress={()=>onChange(on?value.filter(x=>x!==o):[...value,o])}/>;})}
  </View>
 </View>;
}
