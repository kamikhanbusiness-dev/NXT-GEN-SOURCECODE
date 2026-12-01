-- ============================================================================
-- 0004 Availability slots, appointments (double-booking safe), transactional outbox.
-- ============================================================================

create table public.availability_slots (
  id           uuid primary key default gen_random_uuid(),
  resource_key text not null default 'team-1' check (resource_key ~ '^[a-z0-9_-]+$'),  -- crew / engineer / van
  service_id   uuid references public.services (id),   -- null = any service
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  timezone     text not null default 'Europe/London',
  capacity     smallint not null default 1 check (capacity between 1 and 50),
  booked_count smallint not null default 0,
  is_blocked   boolean not null default false,
  notes        text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references public.admin_users (id),
  updated_by   uuid references public.admin_users (id),
  deleted_at   timestamptz,
  version      integer not null default 1,
  constraint slots_period_valid check (ends_at > starts_at and ends_at - starts_at <= interval '24 hours'),
  constraint slots_capacity_respected check (booked_count between 0 and capacity),
  constraint slots_no_overlap exclude using gist (
    resource_key with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (deleted_at is null)
);
create index availability_slots_open_idx on public.availability_slots (starts_at)
  where deleted_at is null and not is_blocked;
create index availability_slots_service_idx on public.availability_slots (service_id, starts_at) where deleted_at is null;

create type public.appointment_status as enum ('pending', 'confirmed', 'completed', 'cancelled', 'no_show');

create sequence public.appointment_reference_seq;

create table public.appointments (
  id                   uuid primary key default gen_random_uuid(),
  reference            text not null unique
                         default ('B-' || to_char(now() at time zone 'utc', 'YYYY') || '-' ||
                                  lpad(nextval('public.appointment_reference_seq')::text, 6, '0')),
  -- Secret used by the customer to self-serve cancel/reschedule (only its hash is stored).
  manage_token_hash    text not null,
  lead_id              uuid references public.leads (id),
  quotation_id         uuid references public.quotations (id),
  service_id           uuid not null references public.services (id),
  area_id              uuid references public.service_areas (id),
  slot_id              uuid references public.availability_slots (id),
  starts_at            timestamptz not null,
  ends_at              timestamptz not null,
  customer_timezone    text not null default 'Europe/London',
  status               public.appointment_status not null default 'pending',
  customer_name        text not null,
  email                extensions.citext,
  phone                text,
  address_line         text not null default '',
  postcode             text,
  notes                text not null default '',
  assigned_to          uuid references public.admin_users (id),
  rescheduled_from_id  uuid references public.appointments (id),
  cancelled_at         timestamptz,
  cancelled_by         text check (cancelled_by in ('customer', 'admin', 'system')),
  cancellation_reason  text,
  cutoff_overridden    boolean not null default false,
  reminder_sent_at     timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references public.admin_users (id),
  updated_by           uuid references public.admin_users (id),
  deleted_at           timestamptz,
  version              integer not null default 1,
  constraint appointments_period_valid check (ends_at > starts_at),
  constraint appointments_contactable check (email is not null or phone is not null),
  constraint appointments_cancel_consistent check ((status = 'cancelled') = (cancelled_at is not null))
);
create index appointments_upcoming_idx on public.appointments (starts_at) where status in ('pending', 'confirmed') and deleted_at is null;
create index appointments_slot_idx on public.appointments (slot_id) where status in ('pending', 'confirmed');
create index appointments_service_idx on public.appointments (service_id, status) where deleted_at is null;
create index appointments_lead_idx on public.appointments (lead_id);

alter table public.activity_notes
  add constraint activity_notes_appointment_fk foreign key (appointment_id) references public.appointments (id) on delete cascade;
create index activity_notes_appointment_idx on public.activity_notes (appointment_id, created_at desc) where appointment_id is not null;

alter table public.leads
  add column converted_quotation_id uuid references public.quotations (id),
  add column converted_appointment_id uuid references public.appointments (id);

-- ---------------------------------------------------------------------------
-- Transactional outbox (notifications, webhooks). Claimed with FOR UPDATE SKIP LOCKED.
-- ---------------------------------------------------------------------------
create table public.outbox_events (
  id              bigint generated always as identity primary key,
  topic           text not null,          -- e.g. quotation.submitted, appointment.confirmed
  aggregate_type  text not null,
  aggregate_id    text not null,
  payload         jsonb not null,
  status          text not null default 'pending' check (status in ('pending', 'processing', 'done', 'dead')),
  attempts        smallint not null default 0,
  available_at    timestamptz not null default now(),
  locked_until    timestamptz,
  last_error      text,
  created_at      timestamptz not null default now(),
  processed_at    timestamptz
);
create index outbox_events_due_idx on public.outbox_events (available_at, id) where status in ('pending', 'processing');

do $$
declare t text;
begin
  foreach t in array array['availability_slots', 'appointments'] loop
    perform app.install_row_triggers(format('public.%I', t)::regclass);
  end loop;
end $$;
select app.install_audit('public.availability_slots', 'admin_only');
select app.install_audit('public.appointments', 'admin_only');
