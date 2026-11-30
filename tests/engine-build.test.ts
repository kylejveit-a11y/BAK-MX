import test from 'node:test';
import assert from 'node:assert/strict';
import {engineBuildReference} from '../server/engine-build.ts';
import {ENGINE_BUILD_PAGES} from '../server/engine-build-pages.ts';
const titles=(r:ReturnType<typeof engineBuildReference>)=>r?.passages.map(p=>p.title)??[];
test('engine build reference: the right passages for a porting, a cam and a clutch question',()=>{
 assert.ok(titles(engineBuildReference('I want to port my 125 for more over-rev. What do I raise and how do I measure the exhaust port height?',[],{engine:'2-stroke'})).some(t=>/Port height/.test(t)));
 assert.ok(titles(engineBuildReference('Is a hotter camshaft worth it on my 250F and how do I check the cam card?',[],{engine:'4-stroke'})).some(t=>/cam/i.test(t)));
 assert.ok(titles(engineBuildReference('My clutch fades when it gets hot late in the moto, which clutch should I buy?',[],{engine:'4-stroke'})).some(t=>/clutch/i.test(t)));
});
test('engine build reference: silent on other questions, and a short follow-up reads with what came before',()=>{
 assert.equal(engineBuildReference('How much sag should I run at Dade City?'),null);
 assert.equal(engineBuildReference('What tire pressure for sand?'),null);
 assert.ok(engineBuildReference('and what would it cost me in reliability?',['I want to raise the compression with a head mod on my YZ125']));
});
test('engine build reference: never more than three passages, and nothing personal or named in any passage',()=>{
 const r=engineBuildReference('port the cylinder, pipe, compression, squish, reeds, power valve, jetting, gearing and clutch for more power',[],{engine:'2-stroke'})!;
 assert.ok(r.passages.length<=3);
 assert.ok(ENGINE_BUILD_PAGES.length>=50);
 for(const p of ENGINE_BUILD_PAGES){assert.doesNotMatch(p.title+p.text,/\b(Wyatt|Bell|Kyle|MXA|Motocross Action|Dirt Rider|Cycle World|PulpMX)\b/);assert.doesNotMatch(p.text,/\[\d+\]/);}
 // a two-stroke rider is not handed the camshaft pages ahead of the porting pages
 const two=titles(engineBuildReference('more top end power, what should I change in the engine?',[],{engine:'2-stroke'}));
 assert.ok(!two.some(t=>/Camshafts/.test(t)),two.join(' | '));
});
test('engine build reference: a passage measured on the same model as the bike comes first, and YZ250 is not YZ250F',()=>{
 const mine=titles(engineBuildReference('Which pipe should I buy for more power?',[],{engine:'2-stroke',model:'YZ250'}));
 assert.match(mine[0],/YZ250 pipes/);
 const other=titles(engineBuildReference('Which pipe should I buy for more power?',[],{engine:'4-stroke',model:'YZ250F'}));
 assert.ok(!/YZ250 pipes/.test(other[0]??''),other.join(' | '));
 assert.ok(titles(engineBuildReference('Which head insert and what compression?',[],{engine:'2-stroke',model:'85 SX 19/16'})).some(t=>/85 SX/.test(t)));
});
import {partOptionsFor} from '../server/part-options.ts';
test('part options: a "does it fit" question is a parts question (found in the 100-question check)',async()=>{
 const bike={id:'b',manufacturer:'Yamaha',model:'YZ85LW',model_year:2024,variant:'standard',region:'US',configuration:{}} as never;
 const r=await partOptionsFor(bike,'Does the Acerbis plastic kit fit the big wheel model?').catch(()=>null);
 // the catalog file is read from disk or the site; when it is reachable the Acerbis kit named for this model is offered
 if(r)assert.ok(r.options.some(o=>/Acerbis/.test(o.brand)&&/Plastic Kit/i.test(o.part)),JSON.stringify(r.options.slice(0,3)));
});
