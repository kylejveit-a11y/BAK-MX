// The app guide only helps if a rider's own wording reaches it. These came out of eval set 3 (2026-12-03), where Ask BAK
// answered "I can't confirm" to questions the guide could have answered, because the wording never matched.
import test from 'node:test';
import assert from 'node:assert/strict';
import {appGuideFor,isAppQuestion} from '../shared/app-guide.ts';

const screens=(q:string)=>appGuideFor(q)?.sections.map(s=>s.screen)??[];
test('app questions in rider wording reach the right guide section',()=>{
 for(const [q,screen] of [
  ['can other riders see my setup and where i live','What other riders can see'],
  ['is my location private','What other riders can see'],
  ['who can see my bike','What other riders can see'],
  ['how do i find people to ride with near me','Community'],
  ['how do i follow someone','Community'],
  ['does this work without cell service at the track','No signal at the track'],
  ['does the app work offline','No signal at the track'],
  ['do you guys get paid when i click the parts links','Find a part'],
  ['do you make money off the store links','Find a part'],
  ['what do i get with pro','Ask BAK plan'],
  ['whats the difference between free, premium and pro','Ask BAK plan'],
 ] as const)assert.ok(screens(q).includes(screen),`${q} -> ${screens(q).join(', ')||'nothing'}`);
});
test('riding and bike questions are not mistaken for app questions',()=>{
 for(const q of ['how do i follow a rut','is there a pro circuit pipe for this','is my sag ok at 105','what do the pros run for sag',
  'can other riders pass me easier if i go softer on rebound','is it bad to jump start my dirt bike from my truck','are my valves tight','who can rebuild my shock'])
  assert.equal(isAppQuestion(q),false,q);
});
test('the store-link section carries the commission disclosure and the privacy section says what stays private',()=>{
 const part=appGuideFor('do you get paid for the parts links')!.sections.find(s=>s.screen==='Find a part')!;
 assert.match(part.how.join(' '),/may earn a commission/);assert.doesNotMatch(part.how.join(' '),/\d\s?%/);
 const priv=appGuideFor('who can see my bike')!.sections.find(s=>s.screen==='What other riders can see')!;
 assert.match(priv.how.join(' '),/never shown to other riders/);
});
