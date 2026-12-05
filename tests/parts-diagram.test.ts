import test from 'node:test';
import assert from 'node:assert/strict';
import {diagramRef,diagramRefs,rowsForRef,rowName,rowDetail} from '../shared/parts-diagram.ts';
import {partNumberKey} from '../shared/parts-hunter.ts';
const row=(callout:string,pn='1')=>({id:1,callout,part_number:pn,description:'X',quantity_raw:'1',remarks:''});
test('diagram references: one each, in order, and a double reference uses the diagram one',()=>{
 assert.equal(diagramRef('140 / 37A'),'37A');assert.equal(diagramRef('92015A'),'92015A');assert.equal(diagramRef(''),'');
 const rows=[row('1'),row('2'),row('2'),row('140 / 37A'),row('')];
 assert.deepEqual(diagramRefs(rows),['1','2','37A']);
 assert.equal(rowsForRef(rows,'2').length,2);assert.equal(rowsForRef(rows,'37A').length,1);assert.equal(rowsForRef(rows,'').length,5);assert.equal(rowsForRef(rows,'9').length,0);
});
test('row words: capitals tidied, mixed case left alone, quiet quantity',()=>{
 assert.equal(rowName('BOLT-FLANGED,6X20'),'Bolt-Flanged, 6x20');
 assert.equal(rowName('SCREEN,RR RADIATOR'),'Screen, Rear Radiator');
 assert.equal(rowName('Radiator screen'),'Radiator screen');
 assert.equal(rowDetail({quantity_raw:'2',remarks:'L=120'}),'Qty 2 · L=120');assert.equal(rowDetail({quantity_raw:'0',remarks:''}),'');
});
test('a part number is recognised, words are not',()=>{
 assert.equal(partNumberKey('13271-0041'),'132710041');
 assert.equal(partNumberKey(' 90488 425 000 '),'90488425000');
 assert.equal(partNumberKey('45112-hp0-b81'),'45112HP0B81');
 assert.equal(partNumberKey('2022 kx250 radiator'),'');
 assert.equal(partNumberKey('radiator screen'),'');
 assert.equal(partNumberKey('1234'),'');
 assert.equal(partNumberKey("13271'; drop"),'');
});
