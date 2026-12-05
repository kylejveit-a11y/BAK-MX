/** First-login setup, shared rules (pure, tested). The screens are apps/mobile/src/Welcome.tsx.
 *  hello -> bike -> you -> first -> profile -> answers -> look -> home -> alerts -> done. "you" (weight, level, riding) is only asked once there is a bike to put
 *  it on; a rider who is still shopping goes from the bike step straight to how BAK should answer.
 *  "first" (2026-12-05) offers the first question the moment BAK knows the bike and the rider: a new rider can be reading an answer
 *  for their own bike three screens in, and finish the rest of setup later from Home. */
export type WelcomeStep='hello'|'bike'|'you'|'first'|'profile'|'answers'|'look'|'home'|'alerts'|'done';
export const WELCOME_STEPS:WelcomeStep[]=['hello','bike','you','first','profile','answers','look','home','alerts','done'];
export const welcomeSteps=(s:{hasBike:boolean}):WelcomeStep[]=>WELCOME_STEPS.filter(x=>(x!=='you'&&x!=='first')||s.hasBike);
/** Shown once, and only to an account that has no bike yet: a rider who already uses the app never gets it after an update.
 *  Waits for the Garage to load so a slow connection cannot show setup to someone who has bikes. */
export function shouldShowWelcome(s:{done:boolean;bikesLoaded:boolean;bikeCount:number;started:boolean}){
 if(s.done)return false;
 if(s.started)return true; // once it is open it stays open while the rider adds the bike inside it
 return s.bikesLoaded&&s.bikeCount===0;
}
/** The Home step's two plain questions, turned into the Home blocks they switch on. Blocks the rider was not asked about keep
 *  whatever they were. */
export function homeLayoutFromAnswers<T extends {id:string;on:boolean}>(layout:T[],a:{races:boolean|null;coaching:boolean|null}):T[]{
 return layout.map(b=>b.id==='prep'&&a.races!==null?{...b,on:a.races}:b.id==='coaching'&&a.coaching!==null?{...b,on:a.coaching}:b);
}

/** A starting handle from the name the rider just gave (they can change it): lowercase letters, numbers and underscores,
 *  3 to 24 long. Empty when the name gives nothing usable, so the box starts blank instead of holding a made-up handle. */
export function suggestHandle(name:string):string{
 const base=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,24).replace(/_+$/,'');
 return base.length>=3?base:'';
}
export const validHandle=(h:string)=>/^[a-z0-9_]{3,24}$/.test(h.trim().toLowerCase());
