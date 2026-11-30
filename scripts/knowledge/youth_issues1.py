"""Youth bikes, known issues pass (2026-11-30): YZ85 / YZ85LW, CRF150R / CRF150RB, KTM 50 SX / 50 SX Mini.
What a web pass found that is specific enough to keep. Store "common issues" pages were generic and are not used; one
article's claims that do not fit these bikes (a battery on a CRF150R, engine oil in a two-stroke's coolant) are left out.
No wiring data was found: these bikes' owner's manuals carry no diagrams. usage: python3 scripts/knowledge/youth_issues1.py"""
import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'pre2020'))
from _lib import File
F=File('youth_issues1','yi1','Youth bikes known issues (web pass 2026-11-30)','Yamaha',['YZ85','YZ85LW','CRF150R','CRF150RB','50 SX','50 SX Mini'],list(range(2020,2028)))
art_y=F.src('article','Owner-report round-up, YZ85','https://enginepatrol.com/yamaha-yz85-common-problems/','2026')
art_h=F.src('article','Owner-report round-up, CRF150R','https://enginepatrol.com/honda-crf150r-common-problems/','2026')
thr_k=F.src('forum','Owner thread, 2021 KTM 50 SX bogging after refuel','https://www.vitalmx.com/forums/Moto-Related,20/KTM-50-Help,1386984','2021')
YZ=list(range(2020,2028));LW=list(range(2022,2028));N1='Owner reports gathered second-hand; no failure rate is known.'
def yz(domain,topic,text,vals,conf='low',years=None,note=N1):
    F.R(domain,topic,['YZ85'],years or YZ,text,vals,'COMMUNITY',art_y,conf,note,make='Yamaha')
    F.R(domain,topic,['YZ85LW'],[y for y in (years or YZ) if y in LW],text,vals,'COMMUNITY',art_y,conf,note+' Filed for the large-wheel model too: same frame and engine.',make='Yamaha')
yz('known_issues','head shake after lowering the bike unevenly',"Owners who lower a YZ85 for a small rider report front-end head shake when one end is lowered more than the other. Lower both ends in proportion so the geometry stays the same, then recheck sag, fork height, tire pressure and steering head bearings.",{})
yz('known_issues','fork legs set too low in the clamps',"Some riders report the fork lugs dragging in ruts and heavier steering when the fork legs are slid too far through the clamps. Set both legs to the same height, measure each side, and recheck sag after any change.",{})
yz('known_issues','water pump seal: coolant in the gearbox oil',"On the YZ85 a worn water pump seal lets coolant into the transmission oil: milky gearbox oil, a slipping clutch and poor shifting, sometimes with overheating. Drain both, replace the seal and gasket behind the right-side cover, and refill with fresh oil and coolant.",{},'low',None,'General description from a second-hand round-up; no model years given.')
yz('known_issues','boots catching the lower subframe bolt',"Testers and owners note that a rider's boot can catch on the lower subframe bolt. Keep the bolt tight and check that it is not longer than it needs to be.",{},'low')
yz('chassis','2022 subframe change',"From 2022 the YZ85 has a removable aluminium rear subframe, reported as saving a little over half a pound against the earlier one.",{'subframe':'aluminium, removable (2022 on)'},'medium',LW,'Reported in a published test of the 2022 bike; weight saving as reported, not measured by BAK.')
H=[2012,2013,2014,2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026]
def crf(domain,topic,text,vals,conf='low',note=N1):
    F.R(domain,topic,['CRF150R'],H,text,vals,'COMMUNITY',art_h,conf,note,make='Honda')
    F.R(domain,topic,['CRF150RB'],[2020],text,vals,'COMMUNITY',art_h,conf,note+' Filed for the big-wheel model too: same engine.',make='Honda')
crf('known_issues','hard starting and valve clearance',"CRF150R owners commonly report hard starting, a rough idle and lost power as the valve clearances close up, and several say the valves need checking more often than they expected. When one becomes hard to start, measure the clearances before chasing the carburettor. It is a race engine and owners describe it as harder to start than a trail bike even when healthy.",{})
crf('known_issues','hanging idle',"Owners report a CRF150R idle that hangs high after the throttle is closed. Reported causes are an air leak at the intake boot or a vacuum port, a worn throttle slide plate or seal, and a fuel screw or pilot circuit set too lean. Check for leaks first, then set the fuel screw to the figure in the owner's manual.",{})
crf('power_feel','power comes in late and hard',"Owners describe the CRF150R as soft off the bottom with a strong surge higher in the revs. Riders who want it to pull earlier most often change the gearing first; keeping the air filter clean and the carburettor set correctly matters more on this engine than on a trail bike.",{},'low','Owner descriptions; no dyno figures.')
K=[2020,2021,2022,2023]
def ktm(domain,topic,text,vals,models=('50 SX','50 SX Mini'),conf='low',note='One owner thread about a 2021 50 SX with several experienced repliers; no failure rate is known.'):
    for m in models:F.R(domain,topic,[m],K,text,vals,'COMMUNITY',thr_k,conf,note+(' Filed for the Mini too: the advice does not depend on the carburettor fitted.' if m=='50 SX Mini' else ''),make='KTM')
ktm('known_issues','bogs and dies: plugged carburettor vent and overflow lines',"A 50 SX that bogs, hesitates and dies, often in mud or sand, and then starts normally back at home is commonly a plugged carburettor vent or overflow line. Owners shorten the lines and cut a small slit near each end so they cannot seal, and check the fuel cap vent. One owner found exactly this after the bike died following a refuel.",{})
ktm('known_issues','air filter oil in the slow jet',"Too much air filter oil can run into the carburettor and block the slow (pilot) jet, giving a bike that will not idle or bogs off the bottom. Use less oil, let the filter drain before fitting it, and clean the pilot jet and float bowl when the symptom appears. Debris from the tank does the same; some owners add an inline fuel filter.",{})
ktm('known_issues','stator failure after washing or wet rides',"Owners report 50 SX stators failing, most often after wet rides or pressure washing, with a weak spark that comes and goes. Several carry a spare stator and spark plugs. Keep the pressure washer away from the ignition cover.",{},('50 SX',))
ktm('setups','premix: 60:1 against 50:1',"KTM lists 60:1 premix for the 50 SX. Owners say 50:1 does no harm, but one found his bike smoked and fouled plugs at 50:1 and ran cleaner at 60:1.",{'premix_listed':'60:1'},('50 SX',),'low','Ratio as owners quote it from the manual; confirm against the bike\'s own manual. One owner\'s comparison on a 2018 bike.')
F.write()
