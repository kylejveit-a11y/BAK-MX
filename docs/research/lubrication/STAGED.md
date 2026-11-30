# Lubrication guide and catalog: staged, not in the app (Kyle, 2026-11-30)

Two files Kyle supplied: a 14-page lubrication field guide and a workbook. Both are useful. They are stored here with
first names removed and are **not wired into Ask BAK yet**; they roll in after the engine build and rider learning work.

## What is here
- `guide-passages.json`: the guide's 13 content pages as printed (which oil or grease goes where and why, when a
  different oil is justified, premix and gearbox oil, grease chemistry and service points, fork oil by centistokes,
  filters, chains and hydraulics, assembly and diagnosis, proving a change, reading oil and grease labels).
- `catalog-sheets.json`: every sheet of the workbook. The parts that are new to BAK:
  - Application guide: 27 service points, what to use, why, and the wrong turn to avoid.
  - Product catalog: 123 products by use, with grade, example SKU, limits and the maker's data sheet link.
  - Oil comparisons and maker test data: measured viscosity at 40 and 100 C, viscosity index, HTHS, boiling points.
  - Suspension data: 14 fork and shock oils with real viscosities (maker "weights" do not compare across brands).
  - Grease comparisons and grease test limits.
  - Registry lists: 2,719 four-stroke and 596 two-stroke JASO filings, 282 NLGI-certified greases.
  - Premix calculator (BAK already has a fuel plan; check before adding a second one).
- "Garage specs" covers only three bikes (2025 KTM 450 SX-F, 2025 Triumph TF 250-X, 2023 KTM 85 SX); BAK already holds
  maker oil specs for every bike, so that sheet is a cross-check, not new data.

## How it rolls in
1. Reasoning: add the guide passages to the same retrieval as the engine build reference (`server/engine-build.ts`
   pattern), with its own topic gate (oil, grease, premix, fork oil, brake fluid, chain lube, filter oil).
2. Data: a lookup "does this product meet what my bike asks for": the bike's published grade and standard (already in
   the specs) against the product catalog and the JASO list. Never call a product approved unless its filing or data
   sheet says so.
3. Parts shop: oils and greases as a shop area, using the product catalog rows.
4. Measure with and without on a set of lubricant questions before switching on, as with the engine reference.
