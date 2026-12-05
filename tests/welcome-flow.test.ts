import test from 'node:test';
import assert from 'node:assert/strict';
import {welcomeSteps,shouldShowWelcome,homeLayoutFromAnswers,suggestHandle,validHandle} from '../shared/welcome-flow.ts';
test('first-login setup: only new accounts with no bike, once',()=>{
 assert.equal(shouldShowWelcome({done:false,bikesLoaded:false,bikeCount:0,started:false}),false,'waits for the Garage to load');
 assert.equal(shouldShowWelcome({done:false,bikesLoaded:true,bikeCount:0,started:false}),true);
 assert.equal(shouldShowWelcome({done:false,bikesLoaded:true,bikeCount:2,started:false}),false,'existing riders never see it');
 assert.equal(shouldShowWelcome({done:false,bikesLoaded:true,bikeCount:1,started:true}),true,'stays open after the bike is added inside it');
 assert.equal(shouldShowWelcome({done:true,bikesLoaded:true,bikeCount:0,started:true}),false);
});
test('first-login setup: the rider questions need a bike; still shopping skips them',()=>{
 assert.deepEqual(welcomeSteps({hasBike:true}),['hello','bike','you','first','profile','answers','look','home','alerts','done']);
 assert.deepEqual(welcomeSteps({hasBike:false}),['hello','bike','profile','answers','look','home','alerts','done']);
});
test('first-login setup: the Home questions switch on only the blocks they ask about',()=>{
 const l=[{id:'ask',on:true},{id:'bike',on:true},{id:'next',on:true},{id:'prep',on:false},{id:'coaching',on:false}];
 assert.deepEqual(homeLayoutFromAnswers(l,{races:true,coaching:null}).filter(b=>b.on).map(b=>b.id),['ask','bike','next','prep']);
 assert.deepEqual(homeLayoutFromAnswers(l,{races:false,coaching:true}).filter(b=>b.on).map(b=>b.id),['ask','bike','next','coaching']);
 assert.deepEqual(homeLayoutFromAnswers(l,{races:null,coaching:null}),l);
});
test('first-login setup: the profile step starts the handle from the name given, or leaves it blank',()=>{
 assert.equal(suggestHandle('Kyle'),'kyle');
 assert.equal(suggestHandle('  José  Veit-Smith '),'jose_veit_smith');
 assert.equal(suggestHandle('Al'),'','too short to be a handle: left blank');
 assert.equal(suggestHandle(''),'');
 assert.ok(validHandle(suggestHandle('A very long rider name that runs well past the limit')));
 assert.equal(validHandle('ab'),false);assert.equal(validHandle('Moto_22'),true);assert.equal(validHandle('no spaces'),false);
});
import {setupProgress} from '../shared/setup-progress.ts';
test('finish setting up: lists what is left, and only offers showing the bike once there is a profile',()=>{
 const none={profile:false,avatar:false,rider_details:false,bike_photo:false,bike_shown:false,posted:false};
 const a=setupProgress(none);
 assert.equal(a.total,5);assert.equal(a.done,0);assert.equal(a.complete,false);
 assert.ok(!a.items.some(i=>i.id==='bike_shown'),'no profile: nothing to show the bike on');
 const b=setupProgress({...none,profile:true,rider_details:true});
 assert.equal(b.total,6);assert.equal(b.done,2);assert.deepEqual(b.left.map(i=>i.id),['avatar','bike_photo','bike_shown','post']);
 assert.equal(setupProgress({profile:true,avatar:true,rider_details:true,bike_photo:true,bike_shown:true,posted:true}).complete,true);
});
