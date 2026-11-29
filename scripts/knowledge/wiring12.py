"""Yamaha electrical data for the 2010-2020 owner's service manuals not covered by wiring3.py: YZ250F/YZ450F 2010-2015,
YZ125 2010-2015, YZ250 2010-2020, WR250F and WR450F 2010-2018, YZ250FX 2015. Built from
docs/research/electrical/yamaha-electrical-older.json (yamaha_electrical_extract.py + yamaha_older_extract.py).
Automated reading, so medium confidence. usage: python3 scripts/knowledge/wiring12.py"""
import sys,os,json,re
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'pre2020'))
from _lib import File,root
D=json.load(open(os.path.join(root,'docs/research/electrical/yamaha-electrical-older.json')))
F=File('wiring12_yamaha_older','w-y4',"Yamaha electrical data from owner's service manuals, 2010-2020 gap years (wiring pass 2026-11)",'Yamaha',['YZ250F'],list(range(2010,2021)))
SKIP_LABEL=re.compile(r'^(System voltage|Fuel system voltage)$')
def clean(lab,v):
    v=re.sub(r'\s+',' ',re.sub(r'\((?![^)]*\))[^)]*$','',v)).strip()
    v=re.sub(r'\s*\([^)]*\)','',v).strip()
    v=re.sub(r'\s+',' ',re.sub(r'[^\x00-\x7f–]',' ',v)).strip()
    if not re.search(r'\d',v) or v.startswith(('•','-')) or not re.match(r'^[\d(]',v): return None
    if 'resistance' in lab.lower():
        m=re.match(r'^([\d.,–-]+)\s*(k)?\s*(at [\d. CF–-]+)?',v)
        if not m: return None
        v=m.group(1)+(' kilohms' if m.group(2) else ' ohms')+((' '+m.group(3).strip()) if m.group(3) else '')
    return v
KEEP=re.compile(r'resistance|voltage|spark gap|timing|output|capacity',re.I)
def row(group,lab,v):
    """One line of the old ELECTRICAL specification table in plain words, or None when it is not a test value."""
    if not KEEP.search(lab) or re.search(r'model|manufacturer|armature|type',lab,re.I) or not re.search(r'\d',v):return None
    wires=None;m=re.search(r'\(((?:Black|White|Green|Blue|Red|Yellow|Brown|Pink|Gray|Orange)[^)]*)\)',v)
    if m:wires=re.sub(r'\s*[–-]\s*',' and ',re.sub(r'/\s+','/',m.group(1))).lower();v=v.replace(m.group(0),'')
    v=re.sub(r'\s*k\s*Ω\s*',' kilohms ',v);v=re.sub(r'\s*Ω\s*',' ohms ',v);v=re.sub(r'at 20 °C \(68 °F\)','at 68 F',v);v=re.sub(r'at 100 °C \(212 °F\)','at 212 F',v)
    v=re.sub(r'\s+',' ',v).strip()
    if 'Ω' in v or '°' in v and 'B.T.D.C' not in lab:return None
    if 'resistance' in lab.lower() and 'ohms' not in v:return None   # a number with its unit lost in a multi-market column
    lab=lab.replace(' (color)','').replace('(B.T.D.C.)','(piston position before top dead centre)')
    name=lab if lab.lower().startswith(group.lower().split()[0]) or group in ('Ignition system','CDI','AC magneto') else f"{group.lower()} {lab[0].lower()+lab[1:]}"
    return f"{name[0].lower()+name[1:]} {v}"+(f", measured between {wires}" if wires else '')
n=0
for pub,o in sorted(D.items(),key=lambda x:(x[1]['model'],x[1]['year'])):
    model,y=o['model'],o['year']
    s=F.src('manufacturer',f"Yamaha {y} {model} owner's service manual ({pub})",f'https://library.ymcapps.net/library/om/contents/pdf/10/{pub}_02.pdf',str(y-1))
    comps=[c.replace('option- al','optional').replace('puressure','pressure') for c in (o.get('components') or []) if 2<len(c)<60 and not re.search(r'\d{3,}|WIRING|COLOR',c)]
    seen=[];[seen.append(c) for c in comps if c not in seen];comps=seen
    cols=o.get('colors') or {}
    if len(comps)>=5:
        col=(" Yamaha's wire colour letters: "+', '.join(f"{k} {v.lower()}" for k,v in cols.items() if '/' not in k)+". Two letters with a slash mean a base colour with a stripe (B/W is black with a white stripe).") if len(cols)>=5 else ''
        F.R('ecu_electronics','Wiring diagram: components and wire colour code',[model],[y],f"The {y} {model} wiring diagram shows these parts: "+', '.join(comps)+'.'+col,{'components':comps,'colours':cols},'OEM',s,'medium','Read automatically from the legend of the wiring diagram.')
    vals=[]
    for lab,vs in o['values'].items():
        if SKIP_LABEL.match(lab) or lab.startswith('Diagnostic tool display') or 'out put' in lab: continue
        cv=[c for c in (clean(lab,v) for v in vs) if c]
        if 'temperature sensor' in lab.lower() and not all(' at ' in c for c in cv): cv=[]
        if cv: vals.append(f"{lab[0].lower()+lab[1:]} {' and '.join(cv)}")
    old=[r for r in (row(*x) for x in o.get('spec_rows') or []) if r]
    if len(vals)>=3:
        F.R('ecu_electronics','Electrical test values',[model],[y],f"Electrical test values Yamaha prints for the {y} {model}: "+'; '.join(vals)+". Measure with the coupler unplugged unless the manual says otherwise, probing from the back of the coupler.",{},'OEM',s,'medium','Read automatically from the labelled specification boxes in the electrical chapter; the probe wire colours are not included.')
    if len(old)>=3:
        F.R('ecu_electronics','Electrical test values',[model],[y],f"Electrical test values Yamaha prints for the {y} {model}: "+'; '.join(old)+". Resistances are for a cold engine, with the coupler unplugged.",{},'OEM',s,'medium','Read automatically from the electrical table of the maintenance specifications.')
    if o.get('spark_plug'):
        F.R('ecu_electronics','Spark plug',[model],[y],f"{y} {model} spark plug: {o['spark_plug'].replace('/',' by ').replace(' (resistance type)',', resistor type')}. Gap {o['plug_gap'].replace('–',' to ')}.",{'spark_plug':o['spark_plug'],'plug_gap':o['plug_gap']},'OEM',s,'medium','Read automatically from the general specifications.')
    codes={int(k):re.sub(r'- (?=[a-z])','',v) for k,v in (o.get('codes') or {}).items() if len(v)>8}
    if len(codes)>=5:
        F.R('ecu_electronics','Fault codes',[model],[y],f"Fault codes on the {y} {model}, read with the Yamaha diagnostic tool: "+'; '.join(f"{k} {v.rstrip('.')}" for k,v in sorted(codes.items()))+'.',{'codes':sorted(codes)},'OEM',s,'medium','Read automatically from the fault code pages of the fuel injection chapter.')
    n+=1
F.write();print(n,'manuals',len(F.recs),'records',max(len(r['statement']) for r in F.recs))
import collections;print(collections.Counter(r['topic'] for r in F.recs))
pick=lambda m,y,t:[r['statement'] for r in F.recs if r['statement'].find(f'{y} {m}')>=0 and r['topic']==t]
for a in [('YZ250',2012,'Electrical test values'),('WR450F',2010,'Electrical test values'),('YZ450F',2014,'Fault codes'),('YZ250F',2010,'Spark plug'),('WR450F',2013,'Electrical test values'),('YZ125',2010,'Wiring diagram: components and wire colour code')]:print('\n',a,'\n ',(pick(*a) or ['NONE'])[0][:1300])
