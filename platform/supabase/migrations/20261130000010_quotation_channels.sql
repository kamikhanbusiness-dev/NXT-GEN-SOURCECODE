-- ============================================================================
-- 0010 Quotation channels: where each quotation came from.
--   website_quote = the website's instant quote wizard (priced by the quote estimator)
--   quote_form    = a form built in the admin form designer
--   phone / email / referral / walk_in / other = entered by staff
-- Existing rows all came from the form designer.
-- ============================================================================

alter table public.quotations
  add column channel text not null default 'quote_form'
  constraint quotations_channel_check check (channel in ('website_quote', 'quote_form', 'phone', 'email', 'referral', 'walk_in', 'other'));

create index quotations_channel_idx on public.quotations (channel) where deleted_at is null;

-- Notifications: name the channel and show the estimate range for website quotes.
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
  gbp text := 'FM999,999,990';
begin
  n.source_event_id := e.id;
  n.created_at := e.created_at;
  case e.topic
    when 'lead.created' then
      select full_name, email, phone, source, message into l from public.leads where id = e.aggregate_id::uuid;
      if not found then return null; end if;
      -- Website quote requests now arrive as quotations (one notification, not two).
      if l.source = 'quote_form' and (p ->> 'viaQuotation') = 'true' then return null; end if;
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
      if (p ->> 'channel') = 'website_quote' then
        n.kind := 'quote_request';
        n.title := 'Website quote ' || coalesce(p ->> 'reference', '') || ' from ' || coalesce(p ->> 'customerName', 'a customer');
      else
        n.kind := 'quotation';
        n.title := 'Quotation ' || coalesce(p ->> 'reference', '') || ' from ' || coalesce(p ->> 'customerName', 'a customer');
      end if;
      n.body := case
        when (p ->> 'maxMinor') is not null and (p ->> 'maxMinor') <> (p ->> 'totalMinor')
          then 'Estimate £' || to_char((p ->> 'totalMinor')::numeric / 100, gbp) || ' – £' || to_char((p ->> 'maxMinor')::numeric / 100, gbp)
        when (p ->> 'totalMinor') is not null
          then 'Estimate £' || to_char((p ->> 'totalMinor')::numeric / 100, gbp)
        else '' end
        || coalesce(' · ' || nullif(p ->> 'assigneeName', ''), '');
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
