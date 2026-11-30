"""Husqvarna two-strokes that had no spark plug or ignition data at all: TC 125 and TC 250 2014-2015 and TX 125 2018,
from Husqvarna's owner's manuals for those years (the EU-market editions, the only ones published in English for them).
Every other Husqvarna year already carries these basics in the specifications data. Facts only.
usage: python3 scripts/knowledge/husqvarna_elec1.py"""
import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'pre2020'))
from _lib import File
F=File('husqvarna_elec1','w-hq1',"Husqvarna TC 125 / TC 250 2014-2015 and TX 125 2018 ignition basics (wiring pass 2026-11)",'Husqvarna',['TC 125','TC 250','TX 125'],[2014,2015,2018])
s=F.src('manufacturer',"Husqvarna owner's manuals 2014, 2015 (TC 125 / TC 250) and 2018 (TX 125)",'https://www.husqvarna-motorcycles.com/en-us/service/user-manuals.html','2018')
N="From Husqvarna's owner's manual for this model year (EU-market edition). Confirm against the manual for your exact bike."
IGN="Ignition: contactless, fully electronic, with digital ignition adjustment."
F.R('ecu_electronics','Ignition and spark plug',['TC 125'],[2014,2015],f"2014-2015 Husqvarna TC 125. Spark plug: NGK BR9 ECMVX. Electrode gap 0.60 mm (0.0236 in). Spark plug torque 25 Nm (18.4 lbf ft), thread M14x1.25. {IGN}",{'spark_plug':'NGK BR9 ECMVX','plug_gap':'0.60 mm'},'OEM',s,'high',N,make='Husqvarna')
F.R('ecu_electronics','Ignition and spark plug',['TC 250'],[2014,2015],f"2014-2015 Husqvarna TC 250. Spark plug: NGK BR 8 ECM. Electrode gap 0.60 mm (0.0236 in). Spark plug torque 25 Nm (18.4 lbf ft), thread M14x1.25. {IGN}",{'spark_plug':'NGK BR 8 ECM','plug_gap':'0.60 mm'},'OEM',s,'high',N,make='Husqvarna')
F.R('ecu_electronics','Ignition, spark plug and alternator',['TX 125'],[2018],f"2018 Husqvarna TX 125. Spark plug: NGK BR9 ECMVX. Electrode gap 0.60 mm (0.0236 in). Spark plug torque 25 Nm (18.4 lbf ft), thread M14x1.25. Alternator: 12 V, 75 W. {IGN}",{'spark_plug':'NGK BR9 ECMVX','plug_gap':'0.60 mm','alternator':'12 V, 75 W'},'OEM',s,'high',N,make='Husqvarna')
F.write()
