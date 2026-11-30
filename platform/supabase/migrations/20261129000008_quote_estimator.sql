-- ============================================================================
-- 0008 Quote estimator: the website's online estimate (labels, prices, multipliers,
-- cooling-load rules) moves from nxt-gen/src/config/pricing.ts into the database so it
-- can be edited in the admin portal. Singleton like site_settings; shape validated by
-- quoteEstimatorSchema (@nxtgen/shared-types). Seeded with the launch pricing.
-- ============================================================================

create table public.quote_estimator (
  id          smallint primary key default 1 check (id = 1),
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.admin_users (id),
  created_at  timestamptz not null default now(),
  created_by  uuid references public.admin_users (id),
  version     integer not null default 1,
  constraint quote_estimator_is_object check (jsonb_typeof(data) = 'object')
);

select app.install_row_triggers('public.quote_estimator'::regclass);
select app.install_audit('public.quote_estimator'::regclass);
select app.install_content_revision('public.quote_estimator'::regclass);

-- Prices are admin-only (same rule as service_pricing). The public site reads them.
alter table public.quote_estimator enable row level security;
select app.install_admin_policies('quote_estimator', 'admin', false);
create policy public_read on public.quote_estimator for select to anon using (true);
grant select on public.quote_estimator to anon;
create policy api_select on public.quote_estimator for select to nxtgen_api using (true);
grant select on public.quote_estimator to nxtgen_api;

insert into public.quote_estimator (id, data) values (1, $json${"currency":"GBP","pricesIncludeVat":true,"roundTo":50,"minimumInstallPrice":1600,"cooling":{"wattsPerCubicMetre":40,"wattsPerPerson":100,"occupantsIncluded":2,"safetyMargin":1.1,"insulation":{"good":{"label":"Good","hint":"Modern build, double glazing, insulated loft","multiplier":0.85},"average":{"label":"Average","hint":"Typical 1960s–2000s home","multiplier":1},"poor":{"label":"Poor","hint":"Older property, single glazing, solid walls","multiplier":1.2}},"sunExposure":{"low":{"label":"Low","hint":"North-facing or shaded","multiplier":0.9},"medium":{"label":"Medium","hint":"Some direct sun","multiplier":1},"high":{"label":"High","hint":"South/west-facing, large windows","multiplier":1.2}}},"roomTypes":{"bedroom":{"label":"Bedroom","loadMultiplier":1},"living":{"label":"Living room","loadMultiplier":1},"office":{"label":"Office / study","loadMultiplier":1.1},"kitchen":{"label":"Kitchen","loadMultiplier":1.25},"loft":{"label":"Loft / attic","loadMultiplier":1.2},"conservatory":{"label":"Conservatory","loadMultiplier":1.6},"gardenRoom":{"label":"Garden room","loadMultiplier":1.3},"openPlan":{"label":"Open-plan area","loadMultiplier":1.1},"commercial":{"label":"Commercial space","loadMultiplier":1.15},"serverRoom":{"label":"Server / comms room","loadMultiplier":2}},"unitTypes":{"wallSplit":{"label":"Wall-mounted split","description":"The most popular choice for homes. One indoor unit per outdoor unit.","maxIndoorUnitsPerSystem":1,"systemBase":[650,850],"perIndoorUnit":{"2":[750,1050],"5":[1300,1800],"2.5":[800,1150],"3.5":[950,1350],"7.1":[1850,2500]}},"multiSplit":{"label":"Multi-split","description":"Up to five indoor units running from one outdoor unit — ideal for several rooms.","maxIndoorUnitsPerSystem":5,"systemBase":[1600,2200],"perIndoorUnit":{"2":[650,850],"5":[1000,1350],"2.5":[700,900],"3.5":[800,1050]}},"ducted":{"label":"Ducted system","description":"Hidden in the ceiling void with discreet grilles. Best for new builds and refurbs.","maxIndoorUnitsPerSystem":6,"systemBase":[3200,4200],"perIndoorUnit":{"5":[1200,1650],"10":[2000,2800],"2.5":[900,1300],"3.5":[1000,1400],"7.1":[1500,2100]}},"cassette":{"label":"Ceiling cassette","description":"Flush ceiling units that spread air four ways. Common in offices and shops.","maxIndoorUnitsPerSystem":1,"systemBase":[900,1200],"perIndoorUnit":{"5":[1800,2350],"10":[3000,3900],"3.5":[1500,1950],"7.1":[2300,3000]}}},"installType":{"new":{"label":"New installation","hint":"No existing air conditioning","perSystem":[0,0],"multiplier":1},"replacement":{"label":"Replace an existing system","hint":"Includes safe refrigerant recovery & disposal","perSystem":[200,350],"multiplier":0.95}},"pipework":{"upTo5":{"label":"Up to 5m","perSystem":[0,0]},"6to15":{"label":"6 – 15m","perSystem":[250,450]},"16to25":{"label":"16 – 25m","perSystem":[550,900]},"over25":{"label":"25m +","perSystem":[950,1500]},"unsure":{"label":"Not sure","perSystem":[0,450]}},"outdoorMounting":{"wallLow":{"label":"Wall-mounted, low (below 2m)","perSystem":[0,0]},"wallHigh":{"label":"Wall-mounted, high (2 – 4m)","perSystem":[120,250]},"ground":{"label":"On the ground","perSystem":[60,140]},"roof":{"label":"Flat roof","perSystem":[250,500]}},"floorLevel":{"ground":{"label":"Ground floor","perJob":[0,0]},"first":{"label":"1st floor","perJob":[0,100]},"second":{"label":"2nd – 3rd floor","perJob":[150,350]},"fourth":{"label":"4th floor +","perJob":[350,700]}},"electrics":{"existing":{"label":"Spare circuit / spur available","perSystem":[0,0]},"newCircuit":{"label":"Needs a new dedicated circuit","perSystem":[220,380]},"unsure":{"label":"Not sure","perSystem":[0,380]}},"propertyMultiplier":{"domestic":1,"commercial":1.12},"addOns":{"wifi":{"label":"Wi-Fi smart control","hint":"Control every unit from your phone","unit":"perIndoorUnit","price":[60,120]},"condensatePump":{"label":"Condensate pump","hint":"Needed where water can't drain by gravity","unit":"perIndoorUnit","price":[120,190]},"extendedWarranty":{"label":"Extended 7-year warranty","hint":"Parts & labour, registered with the manufacturer","unit":"perSystem","price":[150,250]},"maintenancePlan":{"label":"Annual maintenance plan","hint":"Yearly service, filter clean & priority call-outs","unit":"annual","price":[90,120]}}}$json$::jsonb)
on conflict (id) do nothing;
