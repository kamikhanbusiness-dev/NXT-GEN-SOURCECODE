-- Two service FAQs for searches the pages didn't answer yet (SEO keyword pass, 24 Dec 2026):
--   /services/domestic  "air to air heat pump": is air conditioning the same thing?
--   /services/repairs   "air con fault code": what to do when the unit shows one.
-- Same pattern as 20261224000020: "Service questions" category, added only if that service doesn't already have
-- the question (so it's safe to re-run, and a question deleted in the Hub isn't brought back while it's soft-deleted).

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$Is air conditioning the same as an air-to-air heat pump?$x$, $x$Yes. A modern split air conditioner is an air-to-air heat pump: it moves heat out of the room in summer and into it in winter, using electricity. It is not the same as an air-to-water heat pump, which feeds radiators and hot water, and the Boiler Upgrade Scheme grant does not cover air-to-air systems.$x$, 'published', 50
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$domestic$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$Is air conditioning the same as an air-to-air heat pump?$x$);

insert into public.faqs (category_id, service_id, question, answer, status, sort_order)
select c.id, s.id, $x$My air con is showing a fault code. What should I do?$x$, $x$Write down the code and the brand and model (on a label on the side of the indoor unit), switch the system off and give us those details when you call. The code helps us work out where to start. Don’t keep resetting a system that shows the same code again.$x$, 'published', 50
from public.faq_categories c, public.services s
where c.slug = 'services' and c.deleted_at is null and s.slug = $x$repairs$x$ and s.deleted_at is null
  and not exists (select 1 from public.faqs f where f.service_id = s.id and f.question = $x$My air con is showing a fault code. What should I do?$x$);
