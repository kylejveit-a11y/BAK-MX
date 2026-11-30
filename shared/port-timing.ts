/** Two-stroke port timing from the rider's own measurements (pure geometry, tested). Crank and rod only: no assumed
 *  figures. h is the distance from the piston crown's edge at top dead centre down to the port's upper edge. */
export type PortTimingInput={stroke_mm:number;rod_mm:number;height_mm:number;port?:'exhaust'|'transfer'};
export type PortTiming={port:'exhaust'|'transfer';stroke_mm:number;rod_mm:number;height_mm:number;opens_atdc_deg:number;duration_deg:number;
 /** what raising the port's upper edge does: duration at 0.5 mm and 1.0 mm less height */ raised:{by_mm:number;opens_atdc_deg:number;duration_deg:number;gain_deg:number}[]};
const rad=Math.PI/180,round1=(n:number)=>Math.round(n*10)/10;
/** Piston travel from top dead centre at a crank angle (slider-crank). */
export const pistonTravel=(stroke:number,rod:number,deg:number)=>{const r=stroke/2,t=deg*rad;return r*(1-Math.cos(t))+rod-Math.sqrt(rod*rod-r*r*Math.sin(t)**2);};
/** The crank angle after top dead centre at which the piston crown uncovers a port edge h below it; null when the
 *  numbers cannot describe a real engine (edge outside the stroke, rod shorter than the crank throw allows). */
export function openingAngle(stroke:number,rod:number,h:number):number|null{
 if(!(stroke>20&&stroke<120&&rod>stroke*0.75&&rod<400&&h>0&&h<stroke))return null;
 let lo=0,hi=180;for(let i=0;i<50;i++){const mid=(lo+hi)/2;if(pistonTravel(stroke,rod,mid)<h)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}
export function portTiming(i:PortTimingInput):PortTiming|null{
 const open=openingAngle(i.stroke_mm,i.rod_mm,i.height_mm);if(open==null)return null;
 const dur=2*(180-open);
 const raised=[0.5,1].flatMap(by=>{const o=openingAngle(i.stroke_mm,i.rod_mm,i.height_mm-by);return o==null?[]:[{by_mm:by,opens_atdc_deg:round1(o),duration_deg:round1(2*(180-o)),gain_deg:round1(2*(180-o)-dur)}];});
 return {port:i.port??'exhaust',stroke_mm:i.stroke_mm,rod_mm:i.rod_mm,height_mm:i.height_mm,opens_atdc_deg:round1(open),duration_deg:round1(dur),raised};
}
const num=(s:string,re:RegExp)=>{const m=re.exec(s);return m?Number(m[1]):null;};
/** Stroke, rod length and port height when the rider gave all three with their names and units in mm ("stroke 54.5 mm,
 *  rod 105 mm, exhaust port 27.5 mm from the top"). Anything less is not guessed at. strokeOnFile is the published stroke. */
export function portTimingFromText(text:string,strokeOnFile:number|null=null):PortTiming[]|null{
 const t=text.replace(/,(\d)/g,'.$1');
 const stroke=num(t,/\bstroke\b[^\d\n]{0,20}(\d{2,3}(?:\.\d+)?)\s*mm/i)??strokeOnFile;
 const rod=num(t,/\b(?:con(?:necting)?[- ]?rod|rod)\b[^\d\n]{0,30}(\d{2,3}(?:\.\d+)?)\s*mm/i);
 if(!stroke||!rod)return null;
 const out:PortTiming[]=[];
 for(const port of ['exhaust','transfer'] as const){
  const h=num(t,new RegExp('\\b'+port+'s?\\b[^\\d\\n]{0,50}?(\\d{1,2}(?:\\.\\d+)?)\\s*mm','i'));
  const r=h?portTiming({stroke_mm:stroke,rod_mm:rod,height_mm:h,port}):null;if(r)out.push(r);
 }
 return out.length?out:null;
}
/** The published stroke from a "Bore × stroke: 54.0 × 54.5 mm" value on file. */
export const strokeFromSpec=(statements:string[])=>{for(const s of statements){const m=/bore\s*[×x]\s*stroke[^\d]{0,12}(\d{2,3}(?:\.\d+)?)\s*[×x]\s*(\d{2,3}(?:\.\d+)?)\s*mm/i.exec(s);if(m)return Number(m[2]);}return null;};
