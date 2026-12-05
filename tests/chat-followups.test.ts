import test from 'node:test';
import assert from 'node:assert/strict';
import {followUps,detailCount} from '../shared/chat-followups.ts';
test('follow-ups fit the answer and never repeat the ride check',()=>{
 assert.deepEqual(followUps(null),[]);
 assert.deepEqual(followUps({setup_changes:[{}]}),['Why that change first?','What if it makes it worse?']);
 assert.equal(followUps({unknowns:['x']})[0],'What should I check first?');
 assert.equal(followUps({hypotheses:[{}]})[0],'Which is most likely?');
 assert.equal(followUps({}).length,3);
 for(const list of [followUps({}),followUps({unknowns:['x']}),followUps({hypotheses:[{}]}),followUps({setup_changes:[{}]})])assert.equal(new Set(list).size,list.length);
});
test('detail count is the number of non-empty background groups',()=>{
 assert.equal(detailCount(null),0);assert.equal(detailCount({hypotheses:[],unknowns:[]}),0);
 assert.equal(detailCount({hypotheses:[1],unknowns:[],specifications:[1,2],claims:[1]}),3);
});
test('saved chats group by day, newest first, empty groups left out',async()=>{
 const {groupChats}=await import('../shared/chat-followups.ts');
 const now=new Date(2026,11,5,9,0,0),at=(d:number,h=8)=>new Date(2026,11,d,h).toISOString();
 const g=groupChats([{id:'a',updated_at:at(1)},{id:'b',updated_at:at(5,7)},{id:'c',updated_at:at(4)},{id:'d',updated_at:at(5,8)},{id:'e',updated_at:new Date(2026,9,1).toISOString()}],now);
 assert.deepEqual(g.map(x=>x.label),['Today','Yesterday','This week','Earlier']);
 assert.deepEqual(g[0].chats.map(x=>x.id),['d','b']);assert.deepEqual(g[2].chats.map(x=>x.id),['a']);
 assert.deepEqual(groupChats([],now),[]);
 assert.deepEqual(groupChats([{id:'x',updated_at:'nonsense'}],now).map(x=>x.label),['Earlier']);
});
