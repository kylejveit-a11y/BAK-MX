# BAK that learns the rider, reasons about engines and picks parts (Kyle, 2026-11-30)

Goal: Ask BAK should do for engine work and parts what it does for suspension, and adjust to each rider over time.
It needs three layers. Suspension has all three; engines and parts have only a thin layer 2.

1. Reasoning: how the thing works as cause and effect (written once, applies to every bike).
2. Data: this exact bike (published values, measured builds). Unknown stays unknown; never an invented number.
3. The rider: weight, level, riding, and what they liked, disliked, want and can do.

## Step 1. Learn the rider (built 2026-11-30)
- Table `rider_insights`: one short sentence per thing learned, with a kind (likes, dislikes, goal, limit, habit),
  an area (suspension, engine, handling, controls, parts, riding, budget, wrenching, other), where it came from and how
  many times it has come up.
- Sources now: the rider's own words in Ask BAK (the answer returns up to 3 `rider_notes`, only things the rider said
  or reported, never guesses, never health, age, family or location) and notes the rider types in themselves.
- Use: the 24 most recent go to every answer as `rider_learned`. They are tie-breakers and starting points. What the
  rider says now always wins; safety limits and published values are never bent to a preference.
- Control: Account > "What BAK has learned about you" lists every note; the rider can remove any of them or add their
  own. Included in the account data export; removed with the account.
- Next sources (not built): a "how did it go?" follow-up after the next ride on any setup change (feeds the setup log
  and a like or dislike); "how is it?" on a part added to the build sheet; coaching results; a cross-bike summary of
  setup-log results (what kinds of change this rider rates better).

## Step 2. Engine reasoning layer (next)
- Two-stroke first: what each port and timing does, pipe, compression and squish, ignition, power valve, reeds, carb
  size; for every change what it gives, what it costs, what must change with it (jetting, fuel, clutch, gearing) and
  what it does to service life. Then four-stroke: cams, compression, head flow, intake and exhaust length, maps.
- Lives beside the suspension and engine workshop knowledge already in the prompt path, selected by the question.
- Porting answers: ask the goal and the rider's skill and tools first; teach measuring and mapping; give cut figures
  only where real figures for that cylinder are on file; say plainly what is irreversible and what it costs in
  reliability and fuel. No invented port heights or timings.

## Step 3. Parts decision flow (after step 2)
Order of reasoning when a rider asks for a part: what problem are they solving (ask if unknown) -> is that part the
right fix or does something cheaper do more -> which option suits this rider (rider_learned, level, riding) -> what it
needs with it -> the pick with the reason and the trade-off, shown next to what they asked for. Tester notes are one
input, not the decision.

## Step 4. Engine data per bike (ongoing)
Stock port timing and heights, compression, squish, carb or throttle body, known builds and what they measured.
Makers publish little of this; riders who measure their own cylinders can contribute. This sets how specific step 2
can get.
