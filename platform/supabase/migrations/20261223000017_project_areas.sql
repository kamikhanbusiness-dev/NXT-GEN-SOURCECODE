-- Our work ↔ service areas: which area pages a project appears on.
--
-- A project can support several area pages (a job in Claypole is proof for both Newark and Grantham),
-- so it holds an ordered list of service_area ids. Ids of deleted or hidden areas are harmless: the
-- public reader joins service_areas under anon RLS, which drops them.
-- Additive (expand-only): the API before this release never reads or writes the column.

alter table public.projects
  add column area_ids uuid[] not null default '{}',
  add constraint projects_area_ids_max check (cardinality(area_ids) <= 20);

-- Area pages ask "which published projects list this area?"
create index projects_area_ids_idx on public.projects using gin (area_ids) where deleted_at is null;
