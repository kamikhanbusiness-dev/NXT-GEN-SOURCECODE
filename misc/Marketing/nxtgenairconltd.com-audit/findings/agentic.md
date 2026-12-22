# Agent readiness: nxtgenairconltd.com (2026-12-22)

## Summary
- **Lighthouse Agentic Browsing: 2/3** (mobile and desktop), Lighthouse 13.8.0, local lab run (PSI returned HTTP 429, quota exceeded). Homepage, /get-a-quote and /contact all scored 2/3.
- **Agent-UX heuristic (separate, local): 100/100** on / and /get-a-quote, status complete.
- What limits agents today is the deliberate pre-launch `Disallow: /`. After launch, the main risk is wrong or unverified facts in page text and metadata, not the markup.

| Audit | Status |
|---|---|
| agent-accessibility-tree | pass |
| cumulative-layout-shift | pass (0) |
| llms-txt | fail (an HTML page is returned with status 200) |
| webmcp-form-coverage, webmcp-registered-tools, webmcp-schema-validity | not applicable |
| ard-schema | not applicable |

Paths: fixing llms-txt changes fail to pass. Publishing an ARD manifest would add a counted audit, but there are no agent resources to list, so do not.

## Can an agent do the job?
| Task | Result | Evidence |
|---|---|---|
| Find the phone number | Yes | Banner link "Call Us Today 07970 070021" on every page checked, plus footer links, `tel:+447970070021` |
| Find the email | Yes | Footer and /contact links |
| Start a quote | Yes | "GET MY PRICE" links; home room-size links are named; step 1 has three named radio groups and "CONTINUE TO ROOMS" |
| Complete quote steps 2-4 | Likely (source review only, not run) | Labelled select, inputs and radios; contact inputs have `autocomplete`; submit is "See my price" then "Request my free survey" (QuoteWizard.tsx, RoomCard.tsx, OptionCards.tsx) |
| Use the contact form | Yes (rendered tree) | "Full name *", "Email *", "Phone", "Enquiry about *", "Message *", consent checkbox, "SEND MESSAGE" |

No forms were submitted. Errors use `role="alert"` and `aria-invalid`, and the success screen is persistent (source review). The spam guard rejects submissions under 3 s with a visible message (`turnstile-spam.guard.ts:22-25`); a multi-step quote will normally exceed that. The website source has no Turnstile token, so setting `TURNSTILE_SECRET` on the API would reject every lead (`turnstile-spam.guard.ts:28-29`); worth a check of production config.

## Findings by priority

### P0 (at launch) - robots.txt blocks everyone
`User-Agent: * / Disallow: /` (deliberate; `NXTGEN_ALLOW_INDEXING=false`). Fix at launch: set it to true and redeploy. `robots.ts` then emits Allow `/`, Disallow `/api/`, which is sufficient.

### P1 - /contact meta description carries a placeholder phone number (worth doing)
"...Call 0115 000 0000." An agent or search snippet could give a customer this number. Source also at `platform/apps/website/src/content/cms-snapshot.json:837` (description) and `:67` (fallback phone). Fix: Hub -> Website -> Pages -> Contact -> description, and correct the fallback snapshot.

### P1 - Unverified claims that agents will repeat (worth doing)
"F-Gas certified" (home meta description) and "since 2012" (/about description). Confirm or remove. Address, hours and service-area questions are in AUDIT-CONTEXT.md.

### P1 - /llms.txt and other unknown top-level URLs return 200 HTML (llms.txt: cheap, nice to have)
`/llms.txt`, `/nope.txt`, `/index.md` and a random probe return 200; `/foo/bar` and the `.well-known` probes return 404. Cause: `app/[slug]/page.tsx:26-36` calls `notFound()` inside `<Suspense>`, after the 200 has been sent (Next docs, streaming.md "Status codes"). The response carries `noindex`, so the search impact is limited.
- Fix for Lighthouse: add `public/llms.txt` (draft in fixes/03-robots-or-llms.txt). Confirm with `lighthouse_agentic.py --local` (expect 3/3).
- Real 404s for unknown slugs (nice to have): the check has to run before streaming starts, for example in `proxy.ts` or outside the Suspense boundary. Verify against Cache Components before adopting.

### Nice to have / not recommended
- Markdown delivery: none (`Accept: text/markdown` returns HTML, no `Vary: Accept`). Skip; no consumer agent is confirmed to request it.
- Content-Signal: absent. Optional; skip unless the owner wants to state a preference.
- WebMCP: no tools registered. Skip for now; accessible forms already serve agents.
- `/.well-known` (api-catalog, OAuth, agent-card, UCP, ard.json): all 404, which is correct for this business. Publish nothing.
- Server rendering: passes (957 words without JavaScript on the homepage). Service and area pages stream content into a hidden div (see AUDIT-CONTEXT.md); JavaScript-less readers that parse the whole HTML still receive the text. Not tested per agent.
- WAF / agent user-agent treatment: **not tested** (no user-agent testing).

## Access policy
| Purpose | Today | At launch with current code |
|---|---|---|
| Training (GPTBot, ClaudeBot, CCBot, Google-Extended, Applebot-Extended) | disallowed | allowed; opting out is the owner's decision |
| Search (OAI-SearchBot, Claude-SearchBot, PerplexityBot) | disallowed | allowed |
| User-triggered (ChatGPT-User, Claude-User, Perplexity-User, Google-Agent) | disallowed, though robots.txt may not apply to ChatGPT-User and is generally ignored by Perplexity-User and Google-Agent | allowed |

## Standards status
- WebMCP: draft; vendor matrix checked 2026-09-23 (90 days old, past the 60-day refresh mark).
- Content-Signal: Cloudflare policy; IETF individual draft expired 2026-04-04; checked 2026-09-23.
- ARD / ai-catalog: emerging proposal; Lighthouse 13.8.0 rules checked 2026-12-12. llms.txt: community proposal.
- Web Bot Auth: IETF draft, checked 2026-09-23; nothing for this site to publish.

## Method notes
Chromium renders ran with the sandbox on. Lighthouse figures are lab results. None of these items is a promise of ranking, citation or traffic.
