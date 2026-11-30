# Held rows review, 2026-11-30

Kyle asked for everything parked in the database to go live where it can. Every non-live row was read and sorted.
Nothing was re-fetched; decisions use the rows' own evidence, the saved extracts in this folder and cross-checks between manuals.

## Specs (`claims`)

| Batch | Rows | Decision |
|---|---|---|
| Kawasaki STAGED, marked superseded | 1,025 | Stay parked. Each was replaced by a re-extracted VERIFIED row from the hashed e-book text. |
| Suzuki REVIEWED | 138 | Stay parked. Every one is word-for-word the same as a VERIFIED row on the same bike. |
| CONFLICTED (Yamaha 49, Honda 37, KTM 17, Husqvarna 16) | 119 | Stay parked. Page checks found they belong to the sibling model in a combined manual (YZ85LW, CRF150RB, 50 SX Mini, TC 50 Mini) or duplicate a verified row with garbled wording. Those sibling models are not bikes in the app. |
| Kawasaki REVIEWED, one setting printed per spring rate | 143 | **Promoted to VERIFIED.** KX65 fork oil level per fork spring (standard and range), KX65 preload range for the standard spring, KX250/KX250X/KX450/KX450X preload nut range per spring, and the 2026 KX65/KX85/KX112 e-book rows (fork oil amount, tyre sizes, overall drive ratio). They were held because the same setting name carries several values; each row states its spring rate. Pairing cross-check: K=52 -> 127.0, K=54 -> 123.0, K=50 -> 125.5 and K=56 -> 123.5 agree across the KX250, KX250X and KX450X manuals; KX65 standard 132 mm agrees with the verified specification row. Document hashes are the ones recorded in `kawasaki/doc_hashes.json`. |
| KTM STAGED 2027 250/300 XC-W cooling nozzle torque | 2 | **Promoted.** Printed "all except HARDENDURO"; the standard XC-W is not the Hardenduro edition. |
| Kawasaki REVIEWED, left parked | 43 | KX65 preload range for optional springs 44/46/50 (pairing not cross-checkable); KX450X 2021-2023 optional 50 and 54 (54 disagrees with the KX450 manual); KX250 2027 (52 and 56 swapped against 2025); PDF-page duplicates of the 2026 e-book rows. |
| KTM/Husqvarna/GasGas 65 "Screw, brake cylinder" 5 Nm and 10 Nm | 14 | Stay parked. Two torques for one name with nothing to say which screw is which. |
| KTM "Total fuel tank capacity: Super unleaded (SX-F BR)" | 10 | Stay parked. Mis-read line (a fuel grade for another market, not a capacity). |
| Husqvarna FX 350 2025 fork air 5 bar | 1 | Stay parked. Same printed oddity as the held KTM coil-fork rows. |
| Triumph TF 250-X cooling capacity and 2025 shock clicks | 6 | Stay parked. They disagree with verified rows from the same handbook family and need a page check. |

## Knowledge (`bike_knowledge`, status HELD)

Released (54 rows): YZ250 power-valve behaviour, primary gear bolt, governor pin wear, crank seal symptoms, one-step-leaner
jetting, stator timing (the YZ250 engine is the same across the filed years); YZ125 power valve pin for 2020-2021 only
(the 2022 engine is new); YZ250X dyno curve shape; TF 250-X early gearbox feel (2024) and the tip-over timing report (2024-2025).

Still held (65 rows): 85 SX spring-kit chart and parents' air pressures (fork changed for 2025, source gives no year); GYTR
ported head and high-compression piston (fitment years not stated); TF 450 owner gearbox fix (source names a model that does
not exist); KTM manual rows with printed oddities (lb/in conversions that disagree, 5 bar printed against a coil fork,
shock high-speed presets that run the wrong way).
