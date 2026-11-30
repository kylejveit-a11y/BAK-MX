import test from 'node:test';
import assert from 'node:assert/strict';
import {lubricationReference,registryLookup} from '../server/lubrication.ts';
import {LUBRICATION_PAGES} from '../server/lubrication-pages.ts';
const titles=(r:ReturnType<typeof lubricationReference>)=>r?.passages.map(p=>p.title)??[];
test('lubrication reference: the right passages for fork oil, premix and grease questions; silent otherwise',()=>{
 assert.ok(titles(lubricationReference('Is a 5W fork oil from one brand the same as another? What viscosity should I compare?')).some(t=>/fork|suspension|viscosity/i.test(t)));
 assert.ok(titles(lubricationReference('What premix oil and ratio for my 85?')).some(t=>/premix|2T/i.test(t)));
 assert.ok(titles(lubricationReference('Which grease for linkage bearings and the steering head?')).some(t=>/grease/i.test(t)));
 assert.equal(lubricationReference('How many clicks of rebound for sand?'),null);
 assert.ok(lubricationReference('which one is thicker?',['I am choosing between two 10W-50 oils']));
 assert.ok((lubricationReference('engine oil gear oil fork oil chain lube grease brake fluid premix')?.passages.length??0)<=3);
 for(const p of LUBRICATION_PAGES)assert.doesNotMatch(p.title+p.text,/\b(Wyatt|Bell|Kyle)\b|https?:\/\//);
});
test('lubrication registry: finds a named product, ignores generic words, says nothing when nothing is named',()=>{
 const r=registryLookup('Is Motul 7100 10W-50 JASO MA2?');
 assert.ok(r?.jaso_4t?.some(x=>/MOTUL/i.test(x.product+x.filed_by)&&/7100/.test(x.product)),JSON.stringify(r?.jaso_4t?.slice(0,3)));
 assert.equal(registryLookup('What synthetic racing oil should I run in my four stroke engine?'),null,'generic words name no product');
 assert.equal(registryLookup('How much sag should I run?'),null);
});
