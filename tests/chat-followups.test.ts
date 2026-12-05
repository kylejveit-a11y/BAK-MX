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
