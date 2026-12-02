// "How BAK works": the short rider's guide to the app. Shown under Account on the phone and the website, and handed to Ask BAK
// when a rider asks how to do something in the app, so the two never say different things. Plain words, no marketing: a rider
// should skim the whole page in about a minute. Plan names come from shared/plans.ts; prices are never written here.
import {CLIPS_MONTHLY,DEFAULT_DAILY,TIER_LABEL,TRIAL_BLOCKS,TRIAL_BLOCK_SIZE,VOICE_MINUTES} from './plans.ts';
import {appGuideTextFor,isAppQuestion} from './app-guide.ts';

export type HowSection={id:string;title:string;lines:string[]};

export const HOW_BAK_WORKS:HowSection[]=[
 {id:'ask',title:'Ask BAK',lines:[
  'Describe what the bike is doing the way you’d tell a buddy: “front pushes in flat turns”, “bogs off the bottom”.',
  'Add a photo any time with the camera button. With more than one bike, pick which one in the chat box.',
  'Race mode comes on by itself on race day: short answers, one change at a time. Tap “Something’s wrong?” on Home for a fault.']},
 {id:'talk',title:'Talk to BAK',lines:[
  'On Pro, tap the blue voice button beside any Ask BAK box and ask out loud. BAK checks your bike’s data first, so there is a short pause, then it answers by voice.',
  'When BAK suggests a change, say “yes” to save it to your Garage or “no” to leave it. In a guided Workshop job say “next”, “go back” or “repeat”.',
  'Pro includes 60 minutes of talk time a month; the meter is on the screen. Tap End when you are done. The conversation is saved in your chats.']},
 {id:'garage',title:'Garage',lines:[
  'Your bikes, your weight and level, and where your clickers and sag are now.',
  'The build sheet is what’s stock and what’s changed. The more of it you fill in, the more exact BAK’s answers get for your bike.']},
 {id:'setup',title:'Setup log and tuning notes',lines:[
  'Log what you changed and how it rode. BAK reads the log, so it knows what you already tried.',
  'Tuning notes are the short things you want to keep: save one under an answer, or write one in the Garage.']},
 {id:'workshop',title:'Workshop',lines:[
  'Guided jobs step by step for your exact bike, with the torque figures on the step.',
  'Hands-free: turn on voice and say “next”, “back” or ask a question while you work.']},
 {id:'specs',title:'Specs and parts',lines:[
  'Your bike’s published figures: clickers, sag, fluids, torques, gearing, and the parts that fit it.',
  'Find a part (menu › Parts): browse by system or search to see the factory and aftermarket parts on file for your bike, copy the part number, see where to buy, and save parts to your own list.',
  'Every figure says where it came from.']},
 {id:'service',title:'Service log',lines:[
  'Log your last oil change, filter or top end with the hours on the bike.',
  'BAK tracks what’s next from the maker’s intervals. A job you’ve never logged is never called due.',
  'Export gives you the whole history as a spreadsheet file to keep, send to your mechanic or hand to a buyer. The Setup log has the same.']},
 {id:'race',title:'Race day, practice day and race prep',lines:[
  'Set a race from Home and it counts down with your prep list. BAK works out a starting setup for the track and the forecast.',
  'On the day, Home becomes your track screen: next moto, quick ask, a fast change log and today’s entries, with the Lock Screen counting down to your next moto. It ends by itself the day after.',
  'Practice day does the same for a day of laps, today: a short checklist, a log for each session (time on track, the setup change, how it rode), and Ask BAK about today. It ends by itself tonight.']},
 {id:'rideday',title:'Ride Day and ride safety',lines:[
  'Ride Day mode is the practice day in big, glove-size buttons: log a session or start a timer, log a setup change in two taps, see your setup, check in how the track is riding. The screen stays on, and a tap lock (auto after 3 minutes if you choose) ignores bumps. Back goes one step at a time.',
  'Ride safety: pick when you’ll be back and BAK texts and emails the people you choose a link to where you were last seen. You get three reminders first; only if you don’t check in 30 minutes after your time does BAK email them. Tap I’m back to end it. Only your last spot is kept.',
  'Right now shows what riders at the track say today (open, watered, muddy, busy). What I ran here shows your setup, tires and weather from your last visits to the same track.']},
 {id:'rides',title:'Ride tracking and lap times',lines:[
  'On a practice day or race day, tap Start recording, put the phone in a zipped pocket and ride. It works with the screen off.',
  'At a track, laps count themselves: every lap time, your best and your average. On a trail you get the route, distance, riding time and top speed.',
  'Lap times from a phone are good to about a second. A stop or a trip through the pits shows as a slow lap and is left out of best and average.',
  'All rides keeps every ride. Open one to see the route and add its riding time to the bike’s hours. Free on every plan. No signal at the track? The ride waits on your phone and sends later.']},
 {id:'where',title:'Where to Ride',lines:[
  'Tracks and riding areas in one list (menu › Where to Ride). For a riding area: what you can ride and how wide, passes, season, hours and rules from the official pages, how riders say it’s riding today, and a trail map for National Forest areas.',
  'Each place has today’s and tomorrow’s forecast and any community events there. Save the ones you ride; they stay on this phone.',
  'Ride here today starts a practice day there. Closures change: check the official page before a long drive.']},
 {id:'fuel',title:'Fuel plan',lines:[
  'What to eat and drink, and when. Enter your weight, height and age once and BAK lays out the day before, race morning, between motos and after, timed to your gate drops.',
  'Nervous stomach on race day? Turn that on and the plan goes easier. Parents can set one up for a child rider. It shows on Home on race day and practice day.']},
 {id:'community',title:'Community and Events',lines:[
  'Community is riders’ builds, setup questions and ride plans. Find riders (at the top of Community) searches riders by name, town, class or bike; follow a rider from the list or their profile, and the Following filter shows only posts from riders you follow. Near me (on the Community feed and in Find riders) shows riders and posts within 25, 50, 100 or 250 miles; it works once you set your riding area, which is saved as a rounded spot a few miles across, never your exact location, and can be removed any time. Events are ride days and races near you; filter by level, bike size and riding to find your crew, and say you’re going so they show on Home.']},
 {id:'messages',title:'Messages',lines:[
  'Message a rider from their post or an event. New messages show on Home.']},
 {id:'widgets',title:'Widgets and Siri',lines:[
  'The Home Screen widget shows hours, next service and your last setup change. The Lock Screen counts down to your next moto and keeps your workshop step up.',
  'Say “Hey Siri, ask BAK” and ask the question. iPhone only.']},
 {id:'menu',title:'The menu and inviting a friend',lines:[
  'The three lines at the top right open the menu: every feature is listed there, with your account at the top.',
  'Invite a friend (menu › Invite a friend): share your code. You get 10 free Ask BAK questions when a friend joins and adds a bike, and a free month for every 3 friends who go on a paid plan.']},
 {id:'notifications',title:'Notifications',lines:[
  'Messages, comments, event reminders and service due. Turn each one on or off in Account.']},
 {id:'plans',title:'Plans',lines:[
  `${TIER_LABEL.free}: ${TRIAL_BLOCKS} sets of ${TRIAL_BLOCK_SIZE} Ask BAK questions to start, plus the Garage, the logs, race day, the community and events.`,
  `${TIER_LABEL.premium} adds ${DEFAULT_DAILY.premium} questions a day, ${VOICE_MINUTES.premium} minutes of Talk to BAK and ${CLIPS_MONTHLY.premium} riding clips a month. ${TIER_LABEL.pro} is more of everything: unlimited questions (fair use), ${VOICE_MINUTES.pro} minutes of Talk to BAK, riding clips with no monthly limit and more Action photo edits. Plans are in Account under Ask BAK plan, with the store’s own prices; when your questions are used up the chat shows the way on. Nothing is charged unless you choose a plan.`]},
];

export const HOW_BAK_WORKS_CLOSING='Ask BAK how to do anything in the app and it will tell you.';

/** The whole guide as plain text, one block per section, for Ask BAK's input. */
export function howBakWorksText():string{
 return HOW_BAK_WORKS.map(s=>`${s.title}: ${s.lines.join(' ')}`).join('\n')+'\n'+HOW_BAK_WORKS_CLOSING;
}

/** A question about using the app itself ("how do I add a bike", "what does reduce motion do", "where is the service log"),
 *  not about the bike. The gate lives with the full guide so the two never disagree. */
export function isAppHowTo(message:string):boolean{return isAppQuestion(message);}

/** The app guide for Ask BAK's input, only for a question about the app: the short overview plus the matching sections of
 *  the full guide (or its index when no screen matches). Data for the model, never rider-facing copy. */
export function appHelpKnowledge(message:string):{rules:string;overview:string;guide:string}|null{
 const guide=appGuideTextFor(message);if(guide===null)return null;
 return {rules:'The rider is asking about the BAK MX app itself: a screen, a card, a button or a setting. Answer from the guide below, exactly and step by step, using the labels as they appear on screen (tap Account → Preferences → Answer length → Quick). Say what the thing is for, how to work it, and for a setting what each option does. If a section is marked [BAK can change this for the rider] or a setting [BAK can switch this], offer it: end with "Want me to switch it?" and, if the rider already asked for the change, return the matching app action. Otherwise say exactly where to tap; never claim you changed it. Never guess at a screen, setting or option that is not in the guide: say it is not a setting in the app and suggest Account → Feedback. Figures the app shows (specs, intervals) are the maker\'s published values. Tuning and safety rules still apply to any bike question in the same message.',overview:howBakWorksText(),guide};
}
