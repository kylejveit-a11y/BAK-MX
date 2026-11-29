"""Extra readers for the 2010-2020 Yamaha owner's service manuals that yamaha_electrical_extract.py does not cover:
the ELECTRICAL block of the maintenance specifications (carbureted bikes), the spark plug block, and the per-code
fault pages of the first fuel-injected generation. Facts only; the manuals are not stored.
usage: import and call older(layout_text) -> dict"""
import re
def _j(s): return re.sub(r'\s+',' ',s).strip()
def older(layout):
    o={}
    # spark plug block in the general specifications
    m=re.search(r'\n\s*Spark plug:\s*\n\s*Type/[Mm]anufacturer\s{2,}(.+)\n(?:\s{20,}(\S.*)\n)?\s*(?:Spark plug g|G)ap\s{2,}(.+)',layout)
    if m:o['spark_plug']=_j(m.group(1)+(' '+m.group(2) if m.group(2) else ''));o['plug_gap']=_j(m.group(3))
    # maintenance specifications: ELECTRICAL (Item / Standard / Limit) up to the tightening torques
    rows=[];m=re.search(r'\nELECTRICAL\s*\n\s*Item\s+Standard\s+Limit\s*\n([\s\S]*?)\n\s*TIGHTENING TORQUES',layout)
    if m:
        group='';cur=None
        for l in m.group(1).splitlines():
            if not l.strip() or re.match(r'\s*\d+-\d+\s*$',l) or 'MAINTENANCE SPECIFICATIONS' in l or re.match(r'\s*Item\s+Standard',l) or l.strip()=='ELECTRICAL':continue
            if re.match(r'^\S.*:\s*$',l):group=l.strip().rstrip(':');cur=None;continue
            r=re.match(r'^\s{0,3}(\S.*?)\s{3,}(\S.*?)(?:\s{2,}(----|\S.*))?\s*$',l)
            if r and len(l)-len(l.lstrip())<=3:
                cur=[group,_j(r.group(1)),_j(r.group(2).replace('----',''))];rows.append(cur)
            elif cur is not None and len(l)-len(l.lstrip())>20 and re.match(r'\s*\(?(Black|White|Green|Blue|Red|Yellow|Brown|Pink|Gray|Orange|Ground)',l):cur[2]=_j(cur[2]+' '+l.replace('----',''))
    o['spec_rows']=rows
    # per-code pages: "Fault code   12" then the description around "Symptom"
    codes={}
    for m in re.finditer(r'\nFault code\s{3,}(\d{2})\s*\n((?:.*\n){1,6}?)Fail-safe system',layout):
        d=_j(' '.join(re.sub(r'^Symptom','',x).strip() for x in m.group(2).splitlines()))
        if d and m.group(1) not in codes:codes[m.group(1)]=d
    o['codes']=codes
    return o
