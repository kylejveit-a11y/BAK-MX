"""Yamaha YZ65 2020-2025 and YZ85 2020-2021: spark plug and gap from the owner's manuals (these are owner's manuals, not
service manuals, so there is no wiring diagram or test table to read). usage: python3 scripts/knowledge/yamaha_minis_plug.py"""
import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'pre2020'))
from _lib import File
F=File('yamaha_minis_plug','w-y5',"Yamaha YZ65 and YZ85 spark plug from the owner's manuals (wiring pass 2026-11)",'Yamaha',['YZ65','YZ85'],list(range(2020,2026)))
s=F.src('manufacturer',"Yamaha YZ65 and YZ85 owner's manuals",'https://library.ymcapps.net/library/om/','2025')
N="From Yamaha's owner's manual. The owner's manual has no wiring diagram or electrical test values; those are in the service manual."
F.R('ecu_electronics','Spark plug',['YZ65'],list(range(2020,2026)),"2020-2025 Yamaha YZ65. Spark plug: NGK BR9ECM. Gap 0.7 to 0.8 mm (0.028 to 0.031 in). To stop the engine, hold the engine stop switch in until it stops.",{'spark_plug':'NGK BR9ECM','plug_gap':'0.7-0.8 mm'},'OEM',s,'high',N,make='Yamaha')
F.R('ecu_electronics','Spark plug',['YZ85'],[2020,2021],"2020-2021 Yamaha YZ85. Spark plug: NGK BR10EG. Gap 0.5 to 0.6 mm (0.020 to 0.024 in).",{'spark_plug':'NGK BR10EG','plug_gap':'0.5-0.6 mm'},'OEM',s,'high',N,make='Yamaha')
F.write()
