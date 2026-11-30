# Sibling models from combined owner's manuals, 2026-11-30

Kyle asked for the four sibling models found in the held-rows review to be added. Three were; one was not.

| Model | Years added | Why these years |
|---|---|---|
| Yamaha YZ85LW | 2022-2027 | The YZ85 manual on file for each of these years prints the large-wheel values with their own model code. The 2020 and 2021 extracts carry no large-wheel values. |
| KTM 50 SX Mini | 2020-2023 | Its US model years (a US spec listing shows it 2014-2023, not 2024 on). The combined 50 SX manual prints Mini sections each year. |
| Honda CRF150RB | 2020 | Only the 2020 combined handbook extract tags which values are the big-wheel bike's. Other years need their own read. |
| Husqvarna TC 50 Mini | not added | The US spec listing shows it for 2019 only, and the TC 50 manuals on file start at 2020. |

## Specs (`claims`), 1,600 rows
Copied in SQL from the standard model's rows of the same manual, same evidence and document hash, new id
`md5(source id | model)`:
- values the manual prints for the sibling (its model code, "MINI" heading or "CRF150RB" tag), including the 119 rows
  that had been rejected from the standard model as CONFLICTED;
- values the manual prints once with no model tag (shared);
- never the values tagged for the standard model only.

## Knowledge (`bike_knowledge`, research ids `sib1-*`), 108 rows
One entry per manual section listing the figures printed for the sibling, tier OEM. Yamaha entries keep the model code
after each value because the manual prints both bikes' values on one line.

## Parts shop (added later the same day)
A sibling gets a part only when the product's own name says it fits ("YZ85 / Big Wheel", "CRF150R / Expert"); stores
file these bikes under the standard model, and family fitment rules are never applied to a sibling. Result: YZ85LW
2022-2026 13 parts each (2027: none listed yet), CRF150RB 2020 85 parts, 50 SX Mini none (no product names it).

## Not done
- Parts shop lists: the sibling has different wheels, tyres, chain, sprockets and (for the Mini) fork, shock and carburettor,
  so the standard bike's parts list was not reused.
- Wiring, known issues, test impressions and setup advice: nothing on hand that is specific to these models.
