-- ============================================================================
-- 0009 Admin notifications: the bell in the admin portal.
--
-- Every prospect-facing event the API already writes to outbox_events (new lead / call-back /
-- quote request, quotation, booking, cancellation, review) becomes a notification row through a
-- trigger, in the same transaction, so no code path can forget to notify. A failure here never
-- blocks the customer's submission (the trigger swallows its own errors).
-- Read state is a per-user "seen up to" timestamp: unread = created after it.
-- ============================================================================

create table public.admin_notifications (
  id               bigserial primary key,
  kind             text not null check (kind in ('callback', 'quote_request', 'enquiry', 'lead', 'quotation', 'booking', 'booking_moved', 'booking_cancelled', 'review')),
  title            text not null,
  body             text not null default '',
  link             text not null,
  source_event_id  bigint unique references public.outbox_events (id) on delete set null,
  created_at       timestamptz not null default now()
);
create index admin_notifications_created_idx on public.admin_notifications (created_at desc);

create table public.admin_notification_state (
  user_id     uuid primary key references public.admin_users (id) on delete cascade,
  seen_at     timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Builds the notification for one outbox event (null = not something admins are told about).
create or replace function app.admin_notification_for(e public.outbox_events)
returns public.admin_notifications
language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
declare
  n   public.admin_notifications;
  p   jsonb := e.payload;
  l   record;
  r   record;
  who text;
begin
  n.source_event_id := e.id;
  n.created_at := e.created_at;
  case e.topic
    when 'lead.created' then
      select full_name, email, phone, source, message into l from public.leads where id = e.aggregate_id::uuid;
      if not found then return null; end if;
      who := coalesce(nullif(l.full_name, ''), 'Someone');
      n.link := '/leads?q=' || coalesce(l.email, l.phone, l.full_name, '');
      if l.source = 'callback' then
        n.kind := 'callback';
        n.title := who || ' asked for a call back';
        n.body := coalesce(l.phone, '');
      elsif l.source = 'quote_form' then
        n.kind := 'quote_request';
        n.title := 'Online quote request from ' || who;
        n.body := left(regexp_replace(coalesce(split_part(l.message, E'\n', 1), ''), '^ONLINE ESTIMATE:\s*', 'Estimate: '), 140);
      elsif l.source = 'contact_form' then
        n.kind := 'enquiry';
        n.title := 'New enquiry from ' || who;
        n.body := left(regexp_replace(coalesce(l.message, ''), '\s+', ' ', 'g'), 140);
      else
        n.kind := 'lead';
        n.title := 'New lead: ' || who;
        n.body := coalesce(l.phone, l.email, '');
      end if;
    when 'quotation.submitted' then
      n.kind := 'quotation';
      n.title := 'Quotation ' || coalesce(p ->> 'reference', '') || ' from ' || coalesce(p ->> 'customerName', 'a customer');
      n.body := case when (p ->> 'totalMinor') is not null
                     then 'Estimate £' || to_char(((p ->> 'totalMinor')::numeric / 100), 'FM999,999,990.00') else '' end;
      n.link := '/quotations/' || coalesce(p ->> 'quotationId', e.aggregate_id);
    when 'appointment.booked' then
      n.kind := 'booking';
      n.title := 'New booking from ' || coalesce(p ->> 'customerName', 'a customer');
      n.body := coalesce(p ->> 'localStart', '') || coalesce(' · ' || (p ->> 'reference'), '');
      n.link := '/appointments';
    when 'appointment.rescheduled' then
      n.kind := 'booking_moved';
      n.title := coalesce(p ->> 'customerName', 'A customer') || ' moved their booking';
      n.body := 'Now ' || coalesce(p ->> 'localStart', '') || coalesce(' · ' || (p ->> 'reference'), '');
      n.link := '/appointments';
    when 'appointment.cancelled' then
      n.kind := 'booking_cancelled';
      n.title := coalesce(p ->> 'customerName', 'A customer') || ' cancelled a booking';
      n.body := coalesce(p ->> 'reference', '') || coalesce(' · ' || nullif(p ->> 'reason', ''), '');
      n.link := '/appointments';
    when 'review.submitted' then
      select author_name, rating into r from public.reviews where id = e.aggregate_id::uuid;
      n.kind := 'review';
      n.title := coalesce(r.rating::text, p ->> 'rating', '?') || '★ review from ' || coalesce(nullif(r.author_name, ''), 'a customer');
      n.body := 'Waiting for your approval';
      n.link := '/reviews?status=pending';
    else
      return null;
  end case;
  return n;
end $$;

create or replace function app.notify_admins() returns trigger
language plpgsql security definer
set search_path = pg_catalog, public
as $$
declare n public.admin_notifications;
begin
  n := app.admin_notification_for(new);
  if n.kind is not null then
    insert into public.admin_notifications (kind, title, body, link, source_event_id, created_at)
    values (n.kind, n.title, n.body, n.link, n.source_event_id, now())
    on conflict (source_event_id) do nothing;
  end if;
  return new;
exception when others then
  -- Never block a customer's submission because of a notification.
  raise warning 'admin notification skipped for outbox event %: %', new.id, sqlerrm;
  return new;
end $$;

create trigger notify_admins after insert on public.outbox_events
for each row execute function app.notify_admins();

-- Backfill the last 30 days so the bell isn't empty on day one.
insert into public.admin_notifications (kind, title, body, link, source_event_id, created_at)
select n.kind, n.title, n.body, n.link, n.source_event_id, n.created_at
  from public.outbox_events e, lateral app.admin_notification_for(e) n
 where e.created_at > now() - interval '30 days' and n.kind is not null
on conflict (source_event_id) do nothing;

-- Access: every admin (viewer and up) sees notifications; each user owns their read state.
alter table public.admin_notifications enable row level security;
alter table public.admin_notification_state enable row level security;
create policy admin_select on public.admin_notifications for select to authenticated using (app.has_role('viewer'));
grant select on public.admin_notifications to authenticated;
create policy own_state on public.admin_notification_state for all to authenticated
  using (user_id = app.current_user_id()) with check (user_id = app.current_user_id() and app.has_role('viewer'));
grant select, insert, update on public.admin_notification_state to authenticated;
