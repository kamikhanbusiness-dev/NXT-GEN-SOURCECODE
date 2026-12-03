-- ============================================================================
-- 0013 Two user types: Worker and Owner.
--
-- Owner uses the existing `super_admin` key (full access, manages the team); Worker is `worker`.
-- The viewer / editor / admin ranks stay as internal permission thresholds that policies and the API
-- compare against (app.has_role), but nobody can be given them any more.
-- Existing accounts: admin → Owner; viewer / editor → Worker (least privilege; an Owner can promote them).
-- ============================================================================

update public.admin_users set role_key = 'super_admin' where role_key = 'admin';
update public.admin_users set role_key = 'worker' where role_key in ('viewer', 'editor');

alter table public.admin_users alter column role_key set default 'worker';
alter table public.admin_users add constraint admin_users_role_assignable
  check (role_key in ('worker', 'super_admin'));

update public.roles set name = 'Owner',
       description = 'Runs the business: sales, visits, website, settings and the team'
 where key = 'super_admin';
update public.roles set description = 'Field engineer: sees and completes only the visits assigned to them'
 where key = 'worker';
update public.roles set description = 'Internal permission level (not assignable)'
 where key in ('viewer', 'editor', 'admin');
