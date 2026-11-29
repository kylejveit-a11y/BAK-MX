"""Cobra CX50 / CX65 electrical basics 2010-2026 from the owner's manual text layers (docs/research/electrical/cobra-electrical.json,
built by cobra_elec_extract.py): ignition and spark plug, ignition torques, timing, meter checks and care notes.
Years with identical content are merged. Cobra prints no wiring diagram in these manuals, so none is described.
usage: python3 scripts/knowledge/cobra_elec1.py"""
import sys,os,json,re,collections
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'pre2020'))
from _lib import File,root
D=json.load(open(os.path.join(root,'docs/research/electrical/cobra-electrical.json')))
F=File('cobra_elec1','w-cb1',"Cobra CX50 and CX65 electrical basics from the owner's manuals (wiring pass 2026-11)",'Cobra',['CX50 JR','CX50 SR','CX50 FWE','CX50 P3','CX65'],list(range(2010,2027)))
s=F.src('manufacturer',"Cobra owner's manuals, CX50 and CX65",'https://www.cobramoto.com/manuals','2026')
N="From Cobra's owner's manual for this model year. Confirm against the manual for your exact bike."
def plug(p):
    p=re.sub(r'^[–\-\s]+','',p).replace('Auto lite','Autolite').replace(' - ',' ').replace(' – ',' ')
    return re.sub(r'\s+',' ',p).strip()
def q(v): return re.sub(r'“(\w+)”',r'the \1',v).replace('”',' in').replace('“','').replace('–','to').replace('  ',' ')
def tq(label,o):
    if not o:return None
    rest=o['rest'];lock=re.search(r'\b(2\d\d)\b(?:\s*(blue|red))?',rest);size=re.search(r'M\d+\s*[xX]\s*[\d.]+',rest)
    return f"{label} {o['ft_lb']} ft-lb ({o['in_lb']} in-lb, {o['nm']} Nm)"+(f", thread size {size.group(0).replace('X','x')}" if size else '')+(f", thread locker {lock.group(1)}"+(f" ({lock.group(2)})" if lock.group(2) else '') if lock else '')
def recs(o):
    R={};m=o['file_model'].replace('_',' ')
    a=[f"Ignition: {o['ignition_system']}" if o['ignition_system'] else None,f"Spark plug: {plug(o['spark_plug'])}" if o['spark_plug'] else None,f"Plug gap: {q(o['gap'])}" if o['gap'] else None,f"Ignition timing: {q(o['timing_spec'])}" if o['timing_spec'] else None,f"Spark plug cap: {o['plug_cap'].replace(' ','')} ohm" if o['plug_cap'] else None]
    a=[x for x in a if x]
    if a:R['ign']=('Ignition and spark plug','. '.join(a)+'.'+(' To seat the plug, thread it in until the gasket ring takes up, then turn another 1/8 to 1/4 turn.' if o['plug_torque'] else ''),{k:v for k,v in (('spark_plug',plug(o['spark_plug']) if o['spark_plug'] else None),('plug_gap',q(o['gap']) if o['gap'] else None)) if v})
    t=[x for x in (tq('Stator bolts',o['stator_bolts']),tq('Stator cover bolts',o['stator_cover_bolts']),tq('Ignition rotor (flywheel) nut',o['rotor_nut'])) if x]
    if t:R['tq']=('Ignition torques','; '.join(t)+'.'+(f" Flywheel puller: Cobra part {o['puller']}." if o['puller'] else ''),{})
    tm=[]
    if o['timing_text']:
        tm.append(o['timing_text'].replace('2009 ',''))
        if o['timing_marks']:tm.append('With the ignition cover off: '+o['timing_marks'][0].lower()+o['timing_marks'][1:])
        if o['timing_change']:tm.append(o['timing_change'].replace('one must remove','remove').replace(' # ',' part '))
    if o['not_adjustable']:tm.append('Cobra says the ignition timing on this bike is not meant to be adjusted, and that changing it can hurt performance')
    if o['advance_hotter']:tm.append('Advancing the timing makes the engine run hotter')
    if o['dial_tool']:tm.append(f"To confirm the timing Cobra lists a dial indicator tool, part {o['dial_tool']}")
    if tm:R['timing']=('Ignition timing: checking and changing',' '.join(x.rstrip('.')+'.' for x in tm),{})
    ck=[]
    if o['charge_coil']:c=o['charge_coil'];tol=c['tol'] if c['tol'].startswith('0') else '0'+c['tol'];ck.append(f"Ignition charging coils: measure across the {c['wires']} wires in the {c['pins']}-pin stator connector. It should read {c['ohm']} ohm, plus or minus {tol}. Fine-point leads help (Cobra says paper clips work)")
    if o['coil_checks']:ck.append('Ignition coil: from the metal in the plug cap to the coil frame should read about 10 k ohm (if not, suspect a broken wire). From either connector lead to frame ground should read open, no continuity (if not, a wire has shorted to ground). Across both connector leads should read near 0 ohm')
    if o['solenoid']:
        sol=o['solenoid']
        if '20-21' in sol:ck.append('Power valve solenoid: 20 to 21 ohm across its leads. It needs more than 18 volts, which it gets above about 8,600 rpm, to work the valve. If the voltage is low, Cobra says to replace the stator, or possibly the CDI'+(f". Cobra's diagnostic breakout harness is part {o['breakout']}" if o['breakout'] else ''))
        else:ck.append('Power valve solenoid: 21 ohm, and 15 volts above about 8,200 rpm')
    if ck:R['checks']=('Electrical checks with a meter',' '.join(x+'.' for x in ck),{})
    care=[]
    if o['gap_rotor']:care.append('The ignition overheats if the gap between the rotor and stator is too small'+('; the clearance should stay even as the rotor turns' if o['even_clearance'] else ''))
    if o['clean_dry']:care.append('Keep the stator and rotor clean and dry')
    if o['weld']:care.append('Before welding anything on the bike: pull the spark plug cap, unplug the ignition, disconnect the kill switch, scrape the paint bare near the weld and clamp the ground as close to the weld as you can')
    if care:R['care']=('Ignition care and welding precaution','. '.join(care)+'.',{})
    return m,R
merged=collections.OrderedDict()
for o in D:
    m,R=recs(o)
    for key,(topic,body,vals) in R.items():merged.setdefault((m,key,topic,body),{'years':[],'vals':vals})['years'].append(o['year'])
def span(ys):
    ys=sorted(ys);out=[];a=b=ys[0]
    for y in ys[1:]+[None]:
        if y is not None and y==b+1:b=y;continue
        out.append(str(a) if a==b else f"{a}-{b}");a=b=y
    return ', '.join(out)
for (m,key,topic,body),v in merged.items():
    F.R('ecu_electronics',topic,[m],v['years'],f"{span(v['years'])} Cobra {m}. {body}",v['vals'],'OEM',s,'high',N,make='Cobra')
F.write()
print(collections.Counter(k[1] for k in merged),len(F.recs),max(len(r['statement']) for r in F.recs))
for r in F.recs[:60:7]:print('-',r['statement'][:420])
