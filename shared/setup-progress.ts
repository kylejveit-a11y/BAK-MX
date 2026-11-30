/** "Finish setting up": what a rider has and has not filled in, as a short list for Home (pure, tested).
 *  The facts come from /api/setup-progress. Every item is something other riders or BAK can actually use; nothing is
 *  listed just to make a longer list, and the card goes away for good once the rider hides it or finishes. */
export type SetupFacts={profile:boolean;avatar:boolean;rider_details:boolean;bike_photo:boolean;bike_shown:boolean;posted:boolean};
export type SetupItemId='rider'|'profile'|'avatar'|'bike_photo'|'bike_shown'|'post';
export type SetupItem={id:SetupItemId;title:string;detail:string;done:boolean};
export function setupItems(f:SetupFacts):SetupItem[]{
 const items:SetupItem[]=[
  {id:'rider',title:'Your weight and riding level',detail:'BAK sets springs, sag and clickers from these.',done:f.rider_details},
  {id:'profile',title:'Create your rider profile',detail:'A handle, so you can post, comment, RSVP and message.',done:f.profile},
  {id:'avatar',title:'Add a profile photo',detail:'Riders answer someone with a face or a bike far more often.',done:f.avatar},
  {id:'bike_photo',title:'Add a photo of your bike',detail:'It goes on Home and in your Garage.',done:f.bike_photo},
 ];
 // Showing the bike only means something once there is a profile to show it on.
 if(f.profile)items.push({id:'bike_shown',title:'Show your bike on your profile',detail:'Riders see the bike and its parts list. Never your settings, notes or hours.',done:f.bike_shown});
 items.push({id:'post',title:'Make your first post',detail:'Introduce your bike or ask the pits a setup question.',done:f.posted});
 return items;
}
export function setupProgress(f:SetupFacts){const items=setupItems(f),done=items.filter(i=>i.done).length;return {items,done,total:items.length,left:items.filter(i=>!i.done),complete:done===items.length};}
