# Parts and shop: usability rework (next build after 1.0.19)

Raised by Kyle on Dec 4, 2026, after trying to find a 2022 KX250 radiator screen in the app to answer a rider on Facebook and
failing. "I can't even use it and we are the ones who built it."

## What is wrong (from his walkthrough)

1. Too much on the screen. Finding one part means wading through everything at once.
2. The OEM exploded diagram has no way to buy. Rows show the reference, name, part number and quantity and nothing else.
3. OEM parts are not findable in Find a part, even when the partner store sells that exact part number.
4. Tapping a part on the diagram does nothing useful. Other parts sites jump to that row in the list; ours makes the rider
   scroll and hunt.
5. Reference numbers wrap onto two lines ("140 / 37A", "390 / 61"), which makes the list harder to read than the diagram.

## What good looks like

- Tap a callout on the diagram and the list jumps to that row and highlights it; tap a row and the callout lights up.
- Every OEM row with an exact part-number match in the store catalogue shows price, stock and a buy button
  (exact part number only, never by name; never a generic bike page).
- OEM part numbers are searchable in Find a part.
- One-line rows: reference, name, part number, price. No wrapping at phone width.
- Less on screen: one job per screen, the rest behind a tap.

## Order of work

Start with 4 and 5 (pure app work, no data), then 2 and 3 (catalogue matching by OEM number), then 1 (layout).
