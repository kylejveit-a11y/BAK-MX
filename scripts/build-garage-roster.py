"""Generate shared/garage-models.ts from the reviewed launch roster.

Only exact model-years whose identity is CONFIRMED in docs/research/parts-pass14/launch-targets.json
are offered in the Garage picker, plus the original twelve motocross families for 2022-2026 that
already have published evidence, plus model-years confirmed by an OEM manual on file. Any other bike is entered as an owner-declared identity.
Offering a bike in the picker is identity only; it never implies specification coverage.
"""
import json
from collections import defaultdict
roster=json.load(open('docs/research/parts-pass14/launch-targets.json',encoding='utf-8'))
discipline={(f['manufacturer'],f['model']):f['discipline'] for f in roster['families']}
cycle={(f['manufacturer'],f['model']):f['engine_cycle'] for f in roster['families']}
years=defaultdict(set)
for r in roster['rows']:
    if r['identity_status'].startswith('CONFIRMED') and r.get('region','US')=='US' and r.get('variant','standard')=='standard':
        years[(r['manufacturer'],r['model'])].add(r['model_year'])
original={'Yamaha':['YZ250F','YZ450F'],'Honda':['CRF250R','CRF450R'],'Kawasaki':['KX250','KX450'],'KTM':['250 SX-F','450 SX-F'],'Husqvarna':['FC 250','FC 450'],'GasGas':['MC 250F','MC 450F']}
for make,models in original.items():
    for model in models:
        years[(make,model)].update(range(2022,2027))
        discipline.setdefault((make,model),'motocross');cycle.setdefault((make,model),'4-stroke')
# Exact model-years whose identity is confirmed by the cover of an OEM manual on file (docs/research/manual-index/).
manual_confirmed={('Yamaha','YZ450F'):[2018,2019],('Yamaha','YZ250F'):[2019],
 ('GasGas','MC 250F'):[2027],
 # 2027 Honda: the 2027 CRF250R/RX and CRF450R/RX competition handbooks are on file (docs/research/expansion/honda/pass2/REVIEW.md)
 ('Yamaha','YZ250FX'):[2024],   # offered since the Yamaha manual pass; keep so saved bikes stay valid
 ('Honda','CRF250R'):[2027],('Honda','CRF250RX'):[2027],('Honda','CRF450R'):[2027],('Honda','CRF450RX'):[2027],('GasGas','MC 450F'):[2027],('GasGas','MC 350F'):[2025],('GasGas','EX 450F'):[2025],('Husqvarna','FC 350'):[2025],
 # 2027 Triumph: the 2027 TF 250-X / TF 450-X owner's handbook (3850823-US) is on file (docs/research/expansion/gaps/source-hunt-2026-10-30/REPORT.md)
 ('Triumph','TF 250-X'):[2027],('Triumph','TF 450-X'):[2027],
 # CRF150R 2023 and 2024: Honda's own owner's manual and competition handbook for each year are on file (docs/research/expansion/honda/CRF150R_REVIEW_2026-11-03.md)
 ('Honda','CRF150R'):[2023,2024]}
for key,ys in manual_confirmed.items():
    years[key].update(ys)
    discipline.setdefault(key,'motocross');cycle.setdefault(key,'4-stroke')
# 2019 fuel-injected two-strokes (sold as TE 250i / TE 300i and 250 / 300 XC-W TPI): US sale confirmed by the makers'
# 2019 US model announcements (Husqvarna 2019 enduro lineup release; KTM 2019 XC-W unveiling). Added at the owner's
# request 2026-11-26 so the 2019 test records can load. Identity only; no owner's manual is on file for these years.
for key in [('Husqvarna','TE 250'),('Husqvarna','TE 300'),('KTM','250 XC-W'),('KTM','300 XC-W')]:
    years[key].add(2019)
# 2010-2019 bikes: model-years whose own owner's manual was read and loaded (docs/research/older/<batch>/<i>.json, cover checked).
import glob
# Families sold only before 2020 (their own owner's manual is on file); not in the launch roster.
OLDER_FAMILIES={('Husqvarna','FE 350'):('enduro-offroad','4-stroke'),('Husqvarna','FE 501'):('enduro-offroad','4-stroke'),
 ('Husqvarna','TX 125'):('cross-country','2-stroke'),('Honda','CRF250X'):('enduro-offroad','4-stroke'),('Honda','CRF450X'):('enduro-offroad','4-stroke'),('KTM','350 XCF-W'):('enduro-offroad','4-stroke'),('KTM','500 XC-W'):('enduro-offroad','4-stroke')}
for f in glob.glob('docs/research/older/*/[0-9]*.json'):
    j=json.load(open(f,encoding='utf-8')); key=(j['make'],j['model'])
    if key not in discipline and key in OLDER_FAMILIES:
        discipline[key],cycle[key]=OLDER_FAMILIES[key]
    if key in discipline or key in years: years[key].add(int(j['yr']))
# Suzuki RM-Z and the mini bikes (KTM/Husqvarna/GasGas 50-85, YZ65/85, KX65/85/112, CRF150R): US sale confirmed from the
# maker's own US spec sheets, brochures or manuals (docs/research/expansion/new-bikes/roster.json). Identity only.
FOUR={('Suzuki','RM-Z250'),('Suzuki','RM-Z450'),('Honda','CRF150R')}
for r in json.load(open('docs/research/expansion/new-bikes/roster.json',encoding='utf-8'))['roster']:
    if r.get('us_sold') is True:
        key=(r['manufacturer'],r['model']);years[key].add(r['model_year'])
        discipline.setdefault(key,'motocross');cycle.setdefault(key,'4-stroke' if key in FOUR else '2-stroke')
# Model-years with a complete manufacturer parts catalog on file: the manufacturer's own listing confirms the model-year exists.
for r in json.load(open('docs/research/parts-pass14/INVENTORY_STATUS.json',encoding='utf-8'))['rows']:
    t=r['target']
    if r['catalog_inventory_complete'] and t.get('region','US')=='US' and t.get('variant','standard')=='standard' and (t['manufacturer'],t['model']) in discipline:
        years[(t['manufacturer'],t['model'])].add(t['model_year'])
# 2013 KX450 (sold as the KX450F): US sale is confirmed by the magazine tests and shootouts already on file for that
# year. Added at the owner's request 2026-11-26 so those records can load. Identity only; no owner's manual on file.
years[('Kawasaki','KX450')].add(2013)
# Suzuki from the maker's own service manuals the owner supplied 2026-11-26 (Suzuki Germany archive and Suzuki Australia,
# each read cover to cover for its own year): 2017 RM-Z450, 2017 RM-Z250 and 2022 RM85. Added at the owner's request.
for key,y,cyc in [(('Suzuki','RM-Z450'),2017,'4-stroke'),(('Suzuki','RM-Z250'),2017,'4-stroke'),(('Suzuki','RM85'),2022,'2-stroke')]:
    years[key].add(y);discipline.setdefault(key,'motocross');cycle.setdefault(key,cyc)
# Suzuki RM-Z250 and RM-Z450 for 2010, 2011, 2013 and 2014: Suzuki Motor Poland's own owner's manual for each of those
# model years was read (suzuki.pl, model codes L0, L1, L3, L4). Added at the owner's request 2026-11-26.
for m in ('RM-Z250','RM-Z450'):
    years[('Suzuki',m)].update([2010,2011,2013,2014])
# Beta RX, Ducati Desmo450 MX and Cobra CX: brought into scope at the owner's request 2026-11-26. Model-years are the
# ones the maker's own US documents name (Beta USA support index; Ducati's 2026 owner's manual; Cobra's own parts
# manuals on cobramoto.com). Gas models only: Cobra's electric CX3E and CX5E stay out. Identity only until data is loaded.
NEW_MAKES={('Beta','RX 300'):([2021,2022,2023,2024,2025],'2-stroke'),('Beta','RX 450'):([2024,2025,2026,2027],'4-stroke'),
 ('Beta','RX 250'):([2026,2027],'2-stroke'),('Beta','RX 350'):([2026,2027],'2-stroke'),('Ducati','Desmo450 MX'):([2026],'4-stroke'),
 ('Cobra','CX50 JR'):(list(range(2010,2027)),'2-stroke'),('Cobra','CX50 SR'):(list(range(2010,2027)),'2-stroke'),
 ('Cobra','CX50 FWE'):(list(range(2016,2027)),'2-stroke'),('Cobra','CX50 P3'):([2016,2017,2018,2019,2020,2021,2022],'2-stroke'),
 ('Cobra','CX65'):(list(range(2010,2027)),'2-stroke')}
# Sibling models printed in a combined owner's manual with the standard bike, added at the owner's request 2026-11-30
# (docs/research/expansion/gaps/SIBLING_MODELS_2026-11-30.md). Only the model-years whose manual on file prints the
# sibling's own values: YZ85LW 2022-2027, KTM 50 SX Mini 2020-2023 (its US years), CRF150RB 2020.
NEW_MAKES.update({('Yamaha','YZ85LW'):([2022,2023,2024,2025,2026,2027],'2-stroke'),('KTM','50 SX Mini'):([2020,2021,2022,2023],'2-stroke'),('Honda','CRF150RB'):([2020],'4-stroke')})
for key,(ys,cyc) in NEW_MAKES.items():
    years[key].update(ys);discipline.setdefault(key,'motocross');cycle.setdefault(key,cyc)
order={'motocross':0,'cross-country':1,'enduro':2,'enduro-offroad':2}
makes=defaultdict(list)
for (make,model),ys in years.items(): makes[make].append(model)
out={}
for make in sorted(makes):
    out[make]=sorted(makes[make],key=lambda m:(order.get(discipline[(make,m)],3),m))
table={f'{make}|{model}':sorted(ys) for (make,model),ys in sorted(years.items())}
meta={f'{make}|{model}':{'discipline':'enduro' if discipline[(make,model)].startswith('enduro') else discipline[(make,model)],'engine':cycle[(make,model)]} for (make,model) in sorted(years)}
ts='''// GENERATED by scripts/build-garage-roster.py from the reviewed launch roster. Do not edit by hand.
// Selection shortcuts identify bikes; reviewed service applicability is checked separately.
export const garageModels:Record<string,string[]>=%s;
const confirmedYears:Record<string,number[]>=%s;
export const garageModelInfo:Record<string,{discipline:'motocross'|'cross-country'|'enduro';engine:'2-stroke'|'4-stroke'}>=%s;
/** Exact model-years with a confirmed US standard identity. Empty for a bike that is not in the roster. */
export function garageModelYears(make:string,model:string):number[]{return confirmedYears[make+'|'+model]??[];}
export function isRosterBike(make:string,model:string,year:number):boolean{return garageModelYears(make,model).includes(year);}
'''%(json.dumps(out,separators=(',',':')),json.dumps(table,separators=(',',':')),json.dumps(meta,separators=(',',':')))
open('shared/garage-models.ts','w',encoding='utf-8',newline='\n').write(ts)
print(len(years),'families',sum(len(v) for v in years.values()),'model-years')
