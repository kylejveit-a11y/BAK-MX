import test from 'node:test';
import assert from 'node:assert/strict';
import {stampPartsAdded,partsToAskAbout,markAsked,partKey} from '../shared/part-follow-up.ts';
const pipe={s:'exhaust' as const,b:'FMF',n:'Fatty pipe'},bars={s:'controls' as const,b:'Renthal',n:'Twinwall 997'},spare={s:'wheels' as const,b:'Dunlop',n:'MX14 sand tire',o:true};
test('part follow-up: a part new to the sheet is dated; older parts and removed parts are not',()=>{
 const first=stampPartsAdded({installed_parts:[bars]},{installed_parts:[bars,pipe]},'2026-12-01');
 assert.deepEqual(first.parts_added,{[partKey(pipe)]:'2026-12-01'},'the bars were already there, so they get no date');
 const again=stampPartsAdded(first,{installed_parts:[bars,pipe],parts_added:{bogus:'2020-01-01'}},'2026-12-09');
 assert.deepEqual(again.parts_added,{[partKey(pipe)]:'2026-12-01'},'the date holds across saves, whatever the app sends');
 const gone=stampPartsAdded(again,{installed_parts:[bars]},'2026-12-10');
 assert.equal('parts_added' in gone,false);
});
test('part follow-up: asked about once, a week or so after fitting, and never for a part kept off the bike',()=>{
 const cfg={installed_parts:[bars,pipe,spare],parts_added:{[partKey(pipe)]:'2026-12-01',[partKey(spare)]:'2026-12-01'}};
 const at=(d:string)=>new Date(d+'T15:00:00Z').getTime();
 assert.deepEqual(partsToAskAbout(cfg,at('2026-12-03')),[],'too soon');
 const due=partsToAskAbout(cfg,at('2026-12-09'));
 assert.deepEqual(due.map(d=>[d.part,d.days_ago]),[['FMF Fatty pipe',8]]);
 const asked={...cfg,parts_asked:markAsked(cfg,due.map(d=>d.key),'2026-12-09')};
 assert.deepEqual(partsToAskAbout(asked,at('2026-12-12')),[]);
 assert.deepEqual(partsToAskAbout(cfg,at('2027-03-01')),[],'too long ago to ask');
 assert.deepEqual(stampPartsAdded(asked,{installed_parts:[bars,pipe,spare]},'2026-12-12').parts_asked,asked.parts_asked,'the asked mark survives a save');
});
