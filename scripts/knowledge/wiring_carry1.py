"""KTM-group wiring carried to bikes with the identical harness (2026-12-01).
KTM's 2024-2025 wiring diagrams are on file (wiring5_ktm450_2025.json, ids w-k1-*). A bike gets those rows only when the
factory parts lists show the same main wiring harness part number and the same engine control unit part number as the
KTM bikes the diagram was read from: docs/research/electrical/ktm-family-harness-match.json. Tier DERIVED, since the
diagram itself is KTM's. usage: python3 scripts/knowledge/wiring_carry1.py"""
import sys,os,json,collections
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'pre2020'))
from _lib import File,root
src={r['id']:r for r in json.load(open(os.path.join(root,'docs/research/knowledge/wiring5_ktm450_2025.json')))['records']}
ev=json.load(open(os.path.join(root,'docs/research/electrical/ktm-family-harness-match.json')))
F=File('wiring_carry1','w-c1','KTM-group wiring carried to bikes with the identical harness and control unit (2026-12-01)','KTM',[],[2024,2025,2026,2027])
def carry(group,ids,bikes):
    by=collections.OrderedDict()
    for make,model,year in bikes:by.setdefault((make,model),[]).append(year)
    lead=(f"This bike has the same main wiring harness (part {group['main_harness']}) and engine control unit (part {group['engine_control_unit']}) "
          "as the KTM bikes named here, going by both parts lists, so KTM's wiring diagram applies. ")
    for rid in ids:
        r=src[rid]
        note=("Carried over from KTM's diagram because the harness and control unit part numbers match; the diagram itself is KTM's. "
              "Switches and other parts that plug into the harness can differ by brand and model. "+(r.get('notes') or 'Check the wires on the bike before cutting, splicing or back-probing.')).strip()
        for (make,model),years in by.items():
            F.R(r['domain'],r['topic'],[model],sorted(years),lead+r['statement'],r.get('values') or {},'DERIVED',r['source'],'medium',note,make=make)
small=lambda b:b[1].split()[1] in('125','150') or b[1].split()[0] in('125','150')
four=ev['four_stroke'];two=ev['two_stroke']
carry(four,four['source_rows'],four['bikes'])
carry(two,two['source_rows_125_150'],[b for b in two['bikes'] if small(b)])
carry(two,two['source_rows_250_300'],[b for b in two['bikes'] if not small(b)])
F.write()
