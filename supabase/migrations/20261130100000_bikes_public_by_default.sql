-- New bikes show on the rider's profile, with the parts list, unless the rider turns it off (Garage: "Show this bike on my
-- profile"). Bikes that already exist keep whatever the rider chose. Photos stay hand-picked.
alter table public.bikes alter column show_on_profile set default true;
alter table public.bikes alter column build_sheet_public set default true;
