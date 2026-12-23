# Google Analytics 4: switch-on checklist (prepared 23 Dec 2026)

The website side is done (PR #35): a consent banner, Google Analytics loading only after "Accept", and enquiry events. Nothing happens on the live site until a measurement ID is entered in the Hub. Follow the steps **in this order**. The cookie policy must be updated before the ID goes in, or the policy will say "no analytics" while the site asks for it.

## 1. Create the property (about 10 minutes)

At <https://analytics.google.com> → Admin → Create → Property, ideally signed in to **Ian's** Google account (the same one that will own the Business Profile). Then add the agency as **Administrator** (Admin → Property access management).

| Setting | Value |
|---|---|
| Property name | NXTGEN website |
| Reporting time zone | United Kingdom |
| Currency | British pound (GBP) |
| Industry / size | Home services · Small |
| Business objectives | Generate leads |

**Data stream:** Web → `https://nxtgenairconltd.com` → stream name "Website". Copy the **Measurement ID** (`G-…`), but don't put it in the Hub yet.

**Enhanced measurement** (on the stream): keep page views (including "page changes based on browser history events", which the site needs because it navigates without full reloads), scrolls and outbound clicks. Turn **off** "Form interactions" (the site sends its own, more precise form events) and "Site search" (there is no search).

**Privacy settings** (Admin → Data collection and modification):
- Data retention: **14 months**.
- Google signals: **off** (no cross-device ad tracking, and it isn't mentioned in the cookie policy).
- Ads personalisation: **off**.

## 2. Key events (what counts as an enquiry)

Admin → Events → Create key event, one for each name below, spelled exactly as written:

| Event | When the site sends it |
|---|---|
| `quote_submitted` | Online quote sent |
| `contact_submitted` | Contact form sent |
| `callback_submitted` | Call-back request sent |
| `phone_click` | Someone taps the phone number |
| `whatsapp_click` | Someone taps a WhatsApp link |
| `estimate_emailed` | "Email me my estimate" in the quote wizard (optional: it's a softer signal) |

Then Admin → Product links → **Search Console links** → link the `nxtgenairconltd.com` property, which is already verified.

## 3. Update the cookie policy (Hub → Pages → Cookie Policy)

Replace the sections below, then **publish**.

**What this website uses** (replace the whole section):

> This website uses a small number of cookies and browser storage items. Some are strictly necessary and are always on. Analytics cookies are only set if you choose "Accept analytics" in the cookie banner.
>
> **Always on (strictly necessary)**
> - **nxtgen_consent** (local storage): remembers whether you accepted or rejected analytics, so we don't ask again on every page.
> - **nxtgen-quote-v1** (local storage): saves your progress in the online estimator on your own device, so you don't lose it if you leave the page. It is not sent to us, and it is removed when you send your request or start again.
> - **nxtgen-quote-exit-prompt** (session storage): remembers that we have already shown you the "before you go" message, so you only see it once. It is deleted when you close the tab.
> - **nxtgen_preview** (cookie): set only for our own staff while they preview unpublished changes. Visitors never receive it.
>
> **Only if you accept analytics**
> - **_ga** and **_ga_<ID>** (cookies, Google Analytics, up to 2 years): count visits and show us which pages people use and how they found us, so we can improve the site. Google processes this data for us. We do not use it for advertising, and Google signals and ad personalisation are switched off.
> - **nxtgen_first_touch** (session storage): remembers the page your visit started on, so an enquiry still shows how you found us if you reload the page. It is deleted when you close the tab.

**If this changes** (replace with):

> You can change your choice at any time with **Cookie settings** at the bottom of every page. If you withdraw consent, we delete the Google Analytics cookies from your browser.

Keep "Managing cookies" and the contact line. Change "Last updated" to the publish date.

## 4. Update the privacy policy (Hub → Pages → Privacy Policy)

**What we collect and why**: add two items after "Callback requests":

> **How you found us**: with every enquiry or quote request, the first page you visited on our site, the website or search engine that sent you there (if your browser shares it), and any campaign tags in the link (for example from our Google Business Profile). We use this to understand which of our advertising and listings work. It is stored with your enquiry and kept for the same time.
>
> **Website analytics (only if you accept)**: if you choose "Accept analytics", Google Analytics records how you use our website (pages viewed, device type, approximate location from your IP address, and actions such as sending a form or tapping our phone number). See our cookie policy.

**Who we share it with**: add Google to the list of providers:

> …Vercel (website hosting), Resend (email delivery) and, only if you accept analytics cookies, Google (Google Analytics).

**Our legal basis**: add:

> Your consent, for website analytics. You can withdraw it at any time with Cookie settings.

Change "Last updated".

## 5. Switch it on

1. Hub → Site settings → SEO & analytics → **GA4 measurement ID** → paste `G-…` → save. The website picks it up within a few minutes.
2. Test in a private/incognito window:
   - The banner appears. Click **Reject**, then open DevTools → Network and filter for `google`: there should be nothing.
   - Click **Cookie settings** in the footer → **Accept**. Requests to `googletagmanager.com` and `google-analytics.com` should appear, and the visit shows in GA → Reports → **Realtime** within a minute.
   - Send nothing through the real forms (they create real leads in the Hub). To check an event, tap the phone number on a phone: `phone_click` should appear in Realtime.

## Notes

- The Hub's own "Came from" source on every lead and quote works **without** Analytics and without consent. Google Analytics adds visitor numbers, page behaviour and conversion rates on top.
- Consent is the safe choice. The Data (Use and Access) Act 2025 adds a consent exemption for some analytics, but only on conditions and once the relevant provisions are in force. Asking first avoids the question entirely.
