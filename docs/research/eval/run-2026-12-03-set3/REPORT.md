# Set 3 run, 2026-12-03

100 authored questions (`../rider-questions-set3.json`), ten in each of ten areas the earlier sets did not cover, through
the evaluation route on prompt `mx-engineering-102`. One grader (no second blind grade this round).

## Result
- 100 of 100 answered. Median 13.0 s, 90th percentile 20.1 s, slowest 25.8 s. No answer over 260 words.
- No AI provider, magazine, tester, family name, commission rate or internal wording in any answer.
- Graded A or B: 91. C: 6. D: 3. No F and nothing unsafe.
- Strong: brakes, electrical, two-stroke fuel, race day, limits and safety, messy input. Maker figures were cited where on file
  and "not confirmed here" where not.

## Failure found: questions about the app itself
The three D answers and three of the C answers were all app questions answered with "I can't confirm" or a redirect:
plan differences (s3-074), what other riders can see (075), finding riders nearby (078, sent the rider to Facebook groups),
no signal (079), store-link commission (080), and delete account naming only the App Store (076).
Cause: `shared/app-guide.ts` only reaches Ask BAK when the rider's wording matches its word lists, and Find riders, Follow,
Near me, privacy and offline behaviour were not in it. A prompt rule also sent every plan question to the Account page.

## Fix (commits 5ad3fdef and the plan-rule commit, prompt 103)
Guide sections added and wording widened (`tests/app-guide-reach.test.ts`); plan rule now lists what each plan includes
from the guide and still never states a price. Re-asked after deploy: all six answered correctly
(`answers-after-guide-fix.json`, `answers-after-plan-fix.json`). Sentinels from other areas unchanged.

## Not fixed, for later
- s3-002: front tyre pick came in 90/100-21 for a bike that runs 80/100-21 stock; it said to check clearance but should
  lead with the stock size.
- Suzuki RM-Z gaps: clutch free play (015), idle speed (027) and the race service schedule (056) are not on file.
- s3-089: asked what a named magazine picked this year, it declined without offering the shootout notes it has on file.
- s3-087: gave a rough top speed for a 50 that is general knowledge, not a figure on file.
- s3-030: quoted Honda wire colours with no cited fact behind them; check against the manual.
