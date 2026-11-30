import test from 'node:test';
import assert from 'node:assert/strict';
import {pistonTravel,openingAngle,portTiming,portTimingFromText,strokeFromSpec} from '../shared/port-timing.ts';
test('port timing: slider-crank geometry is right at the ends and the middle',()=>{
 assert.equal(pistonTravel(54.5,105,0),0);
 assert.ok(Math.abs(pistonTravel(54.5,105,180)-54.5)<1e-9);
 // at 90 degrees the piston is past half stroke by rod angularity: r + L - sqrt(L^2 - r^2)
 const r=27.25,L=105;assert.ok(Math.abs(pistonTravel(54.5,105,90)-(r+L-Math.sqrt(L*L-r*r)))<1e-9);
 const a=openingAngle(54.5,105,pistonTravel(54.5,105,84))!;assert.ok(Math.abs(a-84)<1e-6,'solving for the angle gives the angle back');
});
test('port timing: duration, and what raising the roof adds',()=>{
 const p=portTiming({stroke_mm:54.5,rod_mm:105,height_mm:27})!;
 assert.equal(p.duration_deg,Math.round(2*(180-openingAngle(54.5,105,27)!)*10)/10);
 assert.ok(p.duration_deg>170&&p.duration_deg<210);
 assert.equal(p.raised.length,2);assert.ok(p.raised[0].gain_deg>0&&p.raised[1].gain_deg>p.raised[0].gain_deg,'a higher roof opens earlier and stays open longer');
 assert.equal(portTiming({stroke_mm:54.5,rod_mm:105,height_mm:60}),null,'an edge below the stroke is not a port');
 assert.equal(portTiming({stroke_mm:54.5,rod_mm:30,height_mm:27}),null);
});
test('port timing: only from numbers the rider named, with the published stroke as a fallback',()=>{
 const got=portTimingFromText('My YZ125: stroke 54.5 mm, rod is 105 mm centre to centre, exhaust port roof is 27,5 mm from the piston at TDC and transfers 41 mm.')!;
 assert.deepEqual(got.map(g=>g.port),['exhaust','transfer']);assert.equal(got[0].height_mm,27.5);
 assert.equal(portTimingFromText('exhaust port is 27.5 mm down, what duration is that?'),null,'no rod length: nothing computed');
 assert.equal(portTimingFromText('rod 105 mm, exhaust 27.5 mm',54.5)![0].stroke_mm,54.5);
 assert.equal(strokeFromSpec(['Specifications / Engine - Bore × stroke: 54.0 × 54.5 mm (2.13 × 2.15 in).']),54.5);
 assert.equal(strokeFromSpec(['Displacement: 125 cm³.']),null);
});
