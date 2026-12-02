import test from 'node:test';
import assert from 'node:assert/strict';
import {followNotification,shouldNotifyRider,effectiveSettings} from '../shared/notifications.ts';
import {parseNotificationLink,riderLink,postLink} from '../shared/notification-links.ts';
import {parseAppLink} from '../apps/mobile/src/appLinkParse.ts';
import {summarizeTaps,type TapRow} from '../shared/store-taps.ts';

const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',P='33333333-3333-4333-8333-333333333333';

test('a new follower notification opens that rider and never repeats for the same follower',()=>{
 const n=followNotification(A,{user_id:B,handle:'rider_b',display_name:'Bee'});
 assert.equal(n.user_id,A);assert.equal(n.title,'Bee started following you');
 assert.equal(n.dedupe_key,'follow:'+B);
 assert.deepEqual(parseNotificationLink(n.link),{screen:'community',post:null,rider:B});
 assert.deepEqual(parseAppLink(n.link),{screen:'community',post:null,rider:B});
 assert.equal(followNotification(A,{user_id:B}).title,'A rider started following you');
});
test('post links keep their old shape and a bad rider id is dropped',()=>{
 assert.deepEqual(parseNotificationLink(postLink(P)),{screen:'community',post:P});
 assert.deepEqual(parseNotificationLink('bakmx://community?rider=nope'),{screen:'community',post:null});
 assert.equal(riderLink(B),'bakmx://community?rider='+B);
});
test('follow notifications respect the comments choice and blocks',()=>{
 const on=effectiveSettings(null,false),off=effectiveSettings({replies:false},false);
 assert.equal(shouldNotifyRider('reply',B,A,on,[]),true);
 assert.equal(shouldNotifyRider('reply',B,A,off,[]),false);
 assert.equal(shouldNotifyRider('reply',B,A,on,[{blocker_id:A,blocked_id:B}]),false);
});

const tap=(at:string,store:string,paying:boolean,source='ios',part=''):TapRow=>({store,source,paying,brand:part?'Pro Taper':'',part_number:part,at});
test('store taps are summed by day, store, source and part',()=>{
 const now=new Date('2026-12-02T18:00:00Z');
 const s=summarizeTaps([
  tap('2026-12-02T01:00:00Z','MotoSport',true,'ios','02-1234'),
  tap('2026-12-02T09:00:00Z','MotoSport',true,'web','02-1234'),
  tap('2026-12-01T23:59:00Z','Cycle Gear',false,'android'),
  tap('2026-10-01T00:00:00Z','MotoSport',true),            // older than the window
  tap('not a date','MotoSport',true),
 ],now,30);
 assert.equal(s.total,3);assert.equal(s.paying,2);assert.equal(s.by_day.length,30);
 assert.deepEqual(s.by_day.at(-1),{day:'2026-12-02',total:2,paying:2});
 assert.deepEqual(s.by_day.at(-2),{day:'2026-12-01',total:1,paying:0});
 assert.equal(s.by_day[0].day,'2026-11-03');
 assert.deepEqual(s.by_store,[{store:'MotoSport',total:2,paying:2},{store:'Cycle Gear',total:1,paying:0}]);
 assert.deepEqual(s.by_source[0],{source:'ios',total:1});
 assert.deepEqual(s.top_parts,[{brand:'Pro Taper',part_number:'02-1234',total:2}]);
});
test('no taps still gives a full, empty month',()=>{
 const s=summarizeTaps([],new Date('2026-12-02T00:00:00Z'));
 assert.equal(s.total,0);assert.equal(s.by_day.length,30);assert.deepEqual(s.by_store,[]);
});
