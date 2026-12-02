import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roundArea,milesAway,NEAR_RADII,NEAR_DEFAULT} from '../shared/rider-types.ts';

test('a riding area is kept rounded, never the exact position',()=>{
 assert.deepEqual(roundArea(28.14637,-82.75692),{lat:28.1,lng:-82.8});
 assert.deepEqual(roundArea(-33.86882,151.20929),{lat:-33.9,lng:151.2});
});
test('distance is said loosely, and the default is one of the choices',()=>{
 assert.equal(milesAway(null),'');assert.equal(milesAway(0),'Nearby');assert.equal(milesAway(10),'Nearby');
 assert.equal(milesAway(30),'About 30 miles away');
 assert.ok((NEAR_RADII as readonly number[]).includes(NEAR_DEFAULT));
});
