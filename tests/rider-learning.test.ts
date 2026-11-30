import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanNotes,noteKey,insightsForPrompt,resultNote,areaOf} from '../shared/rider-learning.ts';
test('rider learning: keeps well-formed notes about riding and the bike, drops repeats and bad shapes',()=>{
 const kept=cleanNotes([
  {kind:'likes',area:'suspension',note:'Prefers a softer initial fork feel over bottoming resistance'},
  {kind:'likes',area:'suspension',note:'prefers softer initial fork feel over bottoming resistance.'},
  {kind:'limit',area:'made-up',note:'Does not split cases; top-end work only'},
  {kind:'opinion',area:'engine',note:'Thinks pipes are loud'},
  {kind:'goal',area:'engine',note:'short'},
  'not an object',
 ]);
 assert.deepEqual(kept.map(k=>[k.kind,k.area]),[['likes','suspension'],['limit','other']]);
 assert.deepEqual(cleanNotes(null),[]);
});
test('rider learning: nothing private is kept, whoever wrote it',()=>{
 for(const note of ['Rides easier since his wrist surgery','Is 14 years old and races supermini','Buying for my son who is new','Lives in Lakeland and rides Dade City','Reach me at rider@example.com'])
  assert.deepEqual(cleanNotes([{kind:'habit',area:'riding',note}]),[],note);
 assert.equal(cleanNotes([{kind:'limit',area:'budget',note:'Wants to keep the pipe and silencer under $600'}]).length,1,'a parts budget is fine');
});
test('rider learning: the same idea in different words is one note; the prompt gets the newest few',()=>{
 assert.equal(noteKey('Prefers a softer fork.'),noteKey('prefers softer fork'));
 const many=Array.from({length:40},(_,i)=>({kind:'habit' as const,area:'riding' as const,note:'note '+i,times:i===0?3:1,source:i===1?'rider' as const:'ask_bak' as const}));
 const p=insightsForPrompt(many);
 assert.equal(p.length,24);assert.equal(p[0].came_up,3);assert.equal(p[1].written_by_rider,true);assert.equal('came_up' in p[2],false);
});
test('rider learning: a result the rider recorded becomes a like or a dislike; no change teaches nothing',()=>{
 assert.deepEqual(resultNote('better','Fork compression 2 clicks softer'),{kind:'likes',area:'suspension',note:'Rated better: Fork compression 2 clicks softer'});
 assert.deepEqual(resultNote('worse','One tooth up on the rear sprocket'),{kind:'dislikes',area:'engine',note:'Rated worse: One tooth up on the rear sprocket'});
 assert.equal(resultNote('no_change','Bar position forward'),null);assert.equal(resultNote('not_tested','Softer fork'),null);assert.equal(resultNote('better','  '),null);
 assert.equal(resultNote('better','Look further ahead into the corner','riding')?.area,'riding');
 assert.equal(areaOf('moved the pegs back'),'controls');assert.equal(areaOf('something else'),'other');
 assert.ok(resultNote('better','x'.repeat(400))!.note.length<=200);
});
