# Requirements

Status: `agreed` · `interpretation` (needs client confirmation) · `pending-content` · `done` · `removed` · `superseded`

| ID | Requirement | Status | Source | Notes / where in code |
|---|---|---|---|---|
| R-01 | Remove air-to-air (source) heat pumps completely. "We don't do them." | done (2026-11-26; heating wording pending Q-02) | Ian, WhatsApp 2026-11-25 22:16 | `nxt-gen/src/content/index.ts` service `heat-pumps`; also heat-pump wording in About value (~L122), FAQ (~L140), blog post (~L157), Hero tagline `components/home/Hero.tsx:27`, Domestic service body. See Q-02 |
| R-02 | Minimum ("from") prices set to £1,600 | done as interpretation: install prices + estimator floor; confirm Q-01 | Ian, 2026-11-25 22:16 | Currently £1,450 (installation, domestic), £2,200 commercial, £95 servicing, £89 repairs. Likely means install prices only. See Q-01. Also check estimator floor in `config/pricing.ts` |
| R-03 | Show equipment brands fitted: Samsung, Daikin, Mitsubishi, Hitachi | done (2026-11-26) | Ian, 2026-11-25 22:16 | Not on site yet |
| R-04 | Use photos of previous installations / completed jobs | pending-content | Ian 22:29, agreed 22:39 | Waiting on photos |
| R-05 | Link Instagram page; consider displaying Instagram content on site | agreed (display = "look at") | Ian 22:29, dev 22:39 | Waiting on link |
| R-06 | Site built for lead generation: turn visitors into enquiries and quote requests | agreed | Ian 22:29 "need good sales"; dev 22:39 | Quote form + contact form in build scope |
| R-07 | Admin area for client to change prices, services and reviews | agreed | Quote; dev message 22:22 | |
| R-08 | Developer hosts and maintains the site (hosting, security, backups, fixes, ~1 hr small changes/month) | agreed | Ian asked 22:16, dev 22:22, quote | £30/month |
| R-09 | Real logo, contact number, email, service areas on site | pending-content (phone + areas confirmed; logo still waiting) | Dev list 2026-11-25; phone + areas Ian 2026-12-17 | Phone: **07970 070021** (R-15). Email already `Sales@nxtgenairconltd.com` (confirm public casing Q-04). Areas: R-14. Logo still outstanding. Live CMS: `site_settings.contact.phone`; seed still had placeholder `0115 000 0000` |
| R-10 | Customer reviews / testimonials on site | pending-content | Dev list 2026-11-25 | Placeholders in `content/index.ts` |
| R-11 | Client reviews a preview and requests changes before full development | agreed | Ian 21:58, dev 22:46 | |
| R-12 | Area and service pages for local SEO | agreed | Quote | New named towns (Newark, Grantham, Southwell) are in quote scope as area pages |
| R-13 | Privacy and cookie pages; Google Analytics + Search Console | agreed | Quote | |
| R-14 | Service coverage: whole of Nottinghamshire, explicitly including Newark, Grantham, Southwell | agreed | Ian, WhatsApp 2026-12-17 | "We will do the whole of Nottinghamshire mate / Inc Newark , Grantham , Southwell". Not a quote change. Engineering applying to hub CMS `service_areas`. Static fallback `platform/scripts/content/source/areas.ts` still lacks those three; CoverageMap already labels Newark & Grantham. Note: Grantham is historically Lincolnshire — client still wants it listed (see conflicts / Q-14) |
| R-15 | Public phone number 07970 070021 on site | agreed | Ian, WhatsApp 2026-12-17 "07970070021" | Display with space as 07970 070021. Engineering applying to `site_settings.contact.phone` |
