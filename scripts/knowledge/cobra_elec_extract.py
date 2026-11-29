"""Cobra electrical facts from the owner's manual text layers (facts only; the manuals themselves are not stored).
usage: python3 scripts/knowledge/cobra_elec_extract.py <folder of YEAR_MODEL.txt> -> docs/research/electrical/cobra-electrical.json"""
import sys,os,re,json,glob
root=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
out=[]
def one(rx,t,flags=re.I|re.M):
    m=re.search(rx,t,flags);return re.sub(r'\s+',' ',m.group(1)).strip() if m else None
def tq(name,t):
    m=re.search(r'^\s*'+name+r'\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(.*)$',t,re.I|re.M)
    if not m:return None
    rest=re.sub(r'\s+',' ',m.group(4)).strip()
    return {'ft_lb':m.group(1),'in_lb':m.group(2),'nm':m.group(3),'rest':rest}
for f in sorted(glob.glob(os.path.join(sys.argv[1],'*.txt'))):
    year,model=os.path.basename(f)[:-4].split('_',1);t=open(f,errors='ignore').read()
    o={'year':int(year),'file_model':model}
    o['ignition_system']=one(r'^\s*Ignition system\s{2,}(.+)$',t)
    o['spark_plug']=one(r'^\s*Spark plug\s{2,}((?!\(SP\)).+)$',t)
    o['gap']=one(r'^\s*Gap\s{2,}(.+)$',t)
    o['timing_spec']=one(r'^\s*Ignition timing\s{2,}(.+)$',t)
    o['timing_text']=one(r'(The ignition timing value for the [^.]*\.)',t,re.I|re.S)
    o['timing_marks']=one(r'(The center mark on the cases is[^.]*\.[^.]*\.(?:[^.]*2\.5°\.)?)',t,re.I|re.S)
    o['timing_change']=one(r'(To change the timing,[^.]*\.[^.]*\.)',t,re.I|re.S)
    o['stator_bolts']=tq('Stator bolts',t);o['stator_cover_bolts']=tq('Stator cover bolts',t);o['rotor_nut']=tq('Ignition rotor nut',t)
    o['plug_torque']=one(r'\(SP\)\s*(To apply the proper torque to the spark plug[^.]*\.)',t,re.I|re.S)
    o['coil_test']=one(r'(To verify if the charging coils[^Ω]*Ω[^.\n]*\.?\s*[^.\n]*Ω?\.?)',t,re.I|re.S)
    o['gap_rotor']=one(r'(Ignition will overheat if the gap[^.]*\.)',t,re.I|re.S)
    o['solenoid']=one(r'Solenoid Troubleshooting:\s*((?:[•\-]\s*.+\n?){1,3})',t)
    o['weld']=one(r'(If you ever need to weld anything on the bike,[^.]*\.)',t,re.I|re.S)
    o['plug_cap']=one(r'SPARK PLUG CAP\s*[–-]?\s*(\d+ ?K?)\s*Ω',t)
    m=re.search(r'charging coils.*?(\w+) and (\w+) wires in the (\w+)[- ]pin stator connector.*?should\s+be\s+([\d.]+)\s*\S?\s*±\s*([\d.]+)',t,re.I|re.S)
    o['charge_coil']={'wires':m.group(1)+' and '+m.group(2),'pins':m.group(3),'ohm':m.group(4),'tol':m.group(5)} if m else None
    o['coil_checks']=bool(re.search(r'To verify the coil with an ohm meter\..*?~10 ?k',t,re.S))
    o['even_clearance']=bool(re.search(r'even clearance as the rotor rotates',t))
    o['not_adjustable']=bool(re.search(r'Ignition timing is not adjustable',t))
    o['advance_hotter']=bool(re.search(r'Advancing the ignition timing will cause the engine to run hotter',t))
    o['dial_tool']=one(r'(\w+)\s+TOOL – DIAL INDICATOR – SPARK TIMING',t)
    o['breakout']=one(r'(\w+)\s+HARNESS – DIAGNOSTIC BREAKOUT',t)
    o['puller']=one(r'(\w+)\s+PULLER – FLYWHEEL',t)
    o['clean_dry']=bool(re.search(r'ignition stator and rotor are clean and dry',t))
    out.append(o)
json.dump(out,open(os.path.join(root,'docs/research/electrical/cobra-electrical.json'),'w'),indent=0,ensure_ascii=False)
print(len(out),'manuals')
