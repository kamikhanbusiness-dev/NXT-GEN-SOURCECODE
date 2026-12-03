-- ============================================================================
-- 0014 The website's instant quote wizard feeds Sales again.
--
-- The wizard (configured in the admin portal → Quote estimator) stays the website's quote form.
-- Each request becomes a New quotation (source = website_quote) carrying the visitor's answers and
-- the server-calculated estimate; Form designer forms still create source = form quotations.
-- "Email me my estimate" creates a lead (source = estimate_email) so the owner can follow it up.
-- ============================================================================

alter table public.quotations
  add column source text not null default 'form' check (source in ('form', 'website_quote')),
  alter column form_id drop not null,
  alter column form_version_id drop not null,
  add constraint quotations_form_source check (source <> 'form' or (form_id is not null and form_version_id is not null));
create index quotations_source_idx on public.quotations (source) where deleted_at is null;

alter type public.lead_source add value if not exists 'estimate_email';

-- The quote page copy describes the live price again (only if it is still the text 0012 set).
update public.site_settings
   set data = jsonb_set(jsonb_set(data, '{content,quotePage,intro}',
                to_jsonb('Answer a few quick questions and watch your price update live. It takes about two minutes and there’s no obligation.'::text)),
              '{content,quotePage,title}', to_jsonb('Your Instant *Air Con* Quote'::text))
 where data #>> '{content,quotePage,intro}'
       = 'Tell us what you need and we’ll arrange a free, no-obligation visit, then send you a fixed quotation. It takes about two minutes.';

-- Notification bell: show the estimate for wizard quotations, and name "estimate emailed" leads.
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
      n.link := '/leads/' || e.aggregate_id;
      if l.source = 'callback' then
        n.kind := 'callback';
        n.title := who || ' asked for a call back';
        n.body := coalesce(l.phone, '');
      elsif l.source::text = 'estimate_email' then
        n.kind := 'lead';
        n.title := who || ' emailed themselves an estimate';
        n.body := coalesce(l.email, '');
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
      if (p ->> 'source') = 'website_quote' then
        n.title := 'Website quote ' || coalesce(p ->> 'reference', '') || ' from ' || coalesce(p ->> 'customerName', 'a customer');
        n.body := 'Estimate £' || to_char((p ->> 'installMin')::numeric, 'FM999,999,990')
                  || ' – £' || to_char((p ->> 'installMax')::numeric, 'FM999,999,990')
                  || coalesce(' · ' || nullif(p ->> 'postcode', ''), '');
      else
        n.title := 'Quotation ' || coalesce(p ->> 'reference', '') || ' from ' || coalesce(p ->> 'customerName', 'a customer');
        n.body := coalesce(p ->> 'postcode', '');
      end if;
      n.link := '/quotations/' || e.aggregate_id;
    when 'visit.completed' then
      n.kind := 'visit_completed';
      n.title := coalesce(p ->> 'completedByName', 'Someone') || ' finished visit ' || coalesce(p ->> 'reference', '');
      n.body := coalesce(p ->> 'customerName', '') || coalesce(' · ' || left(p ->> 'remarks', 120), '');
      n.link := '/visits/' || e.aggregate_id;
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
