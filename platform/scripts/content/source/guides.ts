/**
 * Written advice guides, published as blog posts (SEO keyword pass, 24 Dec 2026). Each one answers a search the
 * service pages don't cover in depth, and links to the page that sells the job.
 *
 * `draftSlug` is the slug of the empty draft the seed created from `posts` in content.ts: the guide fills and
 * publishes that row (renamed to `slug`). Guides without one are new rows.
 *
 * No prices here: they live in the Hub and change, so guides link to /air-conditioning-cost instead.
 * Body is HTML from the rich-text allow-list (p, h2, h3, ul, ol, li, a, strong, em).
 */
export type Guide = {
  draftSlug?: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  /** Finished-work photo only (see the marketing photo rule). */
  cover?: { url: string; alt: string };
  body: string;
};

export const GUIDES_PUBLISHED_AT = '2026-12-24T12:00:00Z';

const html = (s: string) =>
  s
    .trim()
    .split('\n')
    .map((l) => l.trim())
    .join('');

export const guides: Guide[] = [
  {
    draftSlug: 'keeping-a-loft-conversion-cool-in-summer',
    slug: 'loft-conversion-air-conditioning',
    title: 'Loft conversion too hot? How to keep it cool in summer',
    excerpt:
      'Why loft rooms overheat, what helps for free, and when air conditioning is the answer for a loft bedroom or office.',
    category: 'Home comfort',
    tags: ['Loft conversions', 'Home air conditioning', 'Bedrooms'],
    cover: {
      url: 'https://tvapyczbjkovrgmdihgd.supabase.co/storage/v1/object/public/public-media/media/03fef87c-d78f-4176-94ac-a0368a6c1611/IMG_3492.webp',
      alt: 'Samsung outdoor units on the wall of a West Bridgford house, serving a loft bedroom',
    },
    seoTitle: 'Loft Conversion Air Conditioning: Keeping It Cool',
    seoDescription:
      'Why loft conversions overheat, the free fixes worth trying first, and how air conditioning is fitted in a loft bedroom or office. Advice from a Nottingham installer.',
    body: html(`
      <p>A loft conversion is often the hottest room in the house from May to September. If yours is too warm to sleep or work in, the cause is usually the same, and so are the fixes.</p>
      <h2>Why loft rooms overheat</h2>
      <ul>
        <li><strong>The roof takes the full sun.</strong> Tiles heat up through the day, and the warmth works through the roof into the room below.</li>
        <li><strong>Warm air rises.</strong> Heat from the rest of the house collects at the top.</li>
        <li><strong>Rooflights let in a lot of sun.</strong> A roof window faces the sky, so it gains far more heat than a wall window of the same size.</li>
        <li><strong>Good insulation keeps heat in.</strong> The insulation that keeps the room warm in winter also stops it cooling down overnight.</li>
        <li><strong>Small rooms warm up quickly.</strong> Sloping ceilings leave less air to absorb the heat.</li>
      </ul>
      <h2>What to try first</h2>
      <ul>
        <li><strong>Block the sun before it gets in.</strong> External awnings or blinds on rooflights work best. Inside, use blackout or reflective blinds and keep them closed during the day.</li>
        <li><strong>Ventilate at night.</strong> Open the rooflights and a window downstairs when it's cooler outside, so warm air can escape at the top.</li>
        <li><strong>Cut heat sources.</strong> Computers, TVs and old light bulbs all add heat to a small room.</li>
        <li><strong>Use a fan.</strong> It won't lower the temperature, but moving air feels cooler on your skin.</li>
      </ul>
      <p>These help on most days. In a heatwave, or in a loft used as a bedroom or home office, they often aren't enough.</p>
      <h2>Portable air conditioners</h2>
      <p>A portable unit needs a hose out of a window to get rid of its heat, and that's hard to seal on a rooflight. The compressor sits in the room with you, so it's loud at night, and it cools less for the electricity it uses than a fixed system. Portable units are useful as a stopgap but rarely a good answer for a bedroom.</p>
      <h2>Split air conditioning in a loft</h2>
      <p>A split system has a quiet indoor unit in the room and an outdoor unit outside, joined by a small pipe and cable run. In a loft:</p>
      <ul>
        <li>The indoor unit usually goes high on the gable wall or a knee wall, where it can blow across the room. On a sloping ceiling, wall space is the main thing to plan around.</li>
        <li>The pipes can run through the eaves space and down the outside wall, inside a neat cover, to the outdoor unit on a wall bracket, a flat roof or the ground.</li>
        <li>The same system heats in winter. It's an air-to-air heat pump, so it can replace an electric heater in the room.</li>
        <li>Modern indoor units are quiet at low fan speed, which is what matters in a bedroom at night.</li>
      </ul>
      <h2>Getting the size right</h2>
      <p>A loft needs more cooling than a downstairs room of the same floor area, because of the roof and the rooflights. Sizing by floor area alone can leave you with a unit that runs flat out and still can't keep up. We work it out from the room itself at a <a href="/get-a-quote">free survey</a>.</p>
      <h2>Planning permission</h2>
      <p>Most houses in England don't need planning permission for a heat pump air conditioner, as long as it meets the permitted development conditions. Our <a href="/blog/does-air-conditioning-need-planning-permission">planning permission guide</a> explains them.</p>
      <h2>A loft we've cooled</h2>
      <p>We fitted a Samsung system in a <a href="/our-work/loft-bedroom-air-conditioning">loft bedroom in West Bridgford</a> in October 2026. More about cooling bedrooms and lofts is on our <a href="/services/domestic">home air conditioning</a> page, and typical installed prices are in our <a href="/air-conditioning-cost">air conditioning price guide</a>.</p>
    `),
  },
  {
    slug: 'air-con-not-cooling',
    title: 'Air con not cooling? Common causes and what to do',
    excerpt:
      'The checks you can make yourself when home or office air conditioning blows warm air, and the signs that mean you need an engineer.',
    category: 'Repairs',
    tags: ['Repairs', 'Fault finding', 'Servicing'],
    seoTitle: 'Air Con Not Cooling? Causes and What to Do',
    seoDescription:
      'Home or office air conditioning blowing warm air? Safe checks to make yourself, the signs of a refrigerant leak or fault, and when to call an engineer.',
    body: html(`
      <p>If your air conditioning is running but the room isn't getting cooler, start with the simple checks below. Many "faults" turn out to be a setting or a blocked filter. This guide is for wall-mounted, ceiling cassette and ducted systems in homes and offices, not car air con.</p>
      <h2>Checks you can make yourself</h2>
      <h3>1. Mode and temperature</h3>
      <p>Make sure the remote is set to <strong>Cool</strong> (often a snowflake), not Heat, Dry, Fan or Auto. Set the temperature a few degrees below the room temperature. Check that no timer, eco or quiet mode is limiting the fan, and replace the remote's batteries if the display is faint.</p>
      <h3>2. The filters</h3>
      <p>Lift the front panel of the indoor unit and slide out the mesh filters. If they're grey with dust, the unit can't move enough air. Vacuum them or rinse them in lukewarm water, let them dry fully, and refit them. In summer they may need cleaning every few weeks.</p>
      <h3>3. The outdoor unit</h3>
      <p>The outdoor unit has to get rid of the heat taken from the room. Clear leaves, plants and anything stored against it, and remove any cover. When the system is cooling, its fan should be spinning. If it isn't, that's a job for an engineer.</p>
      <h3>4. The room</h3>
      <p>Close windows and doors, shut blinds on sunny windows, and give the system time: on a hot afternoon a room can take a while to come down. If one unit is trying to cool an open-plan space it wasn't sized for, it may never catch up on the hottest days.</p>
      <h3>5. The power</h3>
      <p>If nothing happens at all, check the isolator switch near the outdoor unit and the circuit breaker in your fuse box. If the breaker trips again, leave it off and call an engineer.</p>
      <h2>Signs you need an engineer</h2>
      <ul>
        <li><strong>Ice or frost</strong> on the indoor coil or on the pipes outside. Switch the system off to let it thaw. Ice usually points to low refrigerant or very poor airflow.</li>
        <li><strong>Hissing or bubbling</strong> sounds, or oily marks on the pipe joints: possible refrigerant leaks.</li>
        <li><strong>A flashing light or a fault code</strong> on the display. Write down the code and the brand and model from the label on the indoor unit.</li>
        <li><strong>Water dripping</strong> from the indoor unit. Usually a blocked condensate drain.</li>
        <li><strong>Warm air even with clean filters</strong> and the outdoor fan running.</li>
        <li><strong>Burning smells</strong> or the breaker tripping. Switch off at the isolator and don't use the system until it's checked.</li>
      </ul>
      <h2>Does it just need a regas?</h2>
      <p>Not usually. Unlike car air con, a home or office system is sealed, so it shouldn't lose refrigerant. If it's low, there's a leak. Topping it up without finding and fixing the leak wastes the refrigerant, and the problem comes back. By law, only F-Gas certified engineers can work on the refrigerant.</p>
      <h2>Preventing it next summer</h2>
      <p>Regular <a href="/services/servicing">air conditioning servicing</a> finds most of these problems early: dirty coils, blocked drains, low refrigerant and worn parts. It also keeps the system running efficiently.</p>
      <h2>Need it fixed?</h2>
      <p>We repair all major brands around Nottingham, whoever installed the system. Our <a href="/services/repairs">air conditioning repairs</a> page shows what a callout covers, and our <a href="/air-conditioning-cost">price guide</a> lists typical costs.</p>
    `),
  },
  {
    draftSlug: 'does-air-conditioning-need-planning-permission',
    slug: 'does-air-conditioning-need-planning-permission',
    title: 'Does air conditioning need planning permission?',
    excerpt:
      'When home air conditioning counts as permitted development in England, when it needs consent, and what changes for flats, listed buildings and conservation areas.',
    category: 'Regulations',
    tags: ['Planning permission', 'Home air conditioning', 'Heat pumps'],
    seoTitle: 'Does Air Conditioning Need Planning Permission?',
    seoDescription:
      'When home air conditioning is permitted development in England: the heating condition, the MCS 020(a) noise standard, flats, listed buildings and conservation areas.',
    body: html(`
      <p>For most houses in England, no. Air conditioning that heats as well as cools counts as an air-to-air heat pump, and it can usually be fitted under <strong>permitted development</strong> without a planning application. But there are conditions, and some homes always need permission or consent.</p>
      <p>This guide covers homes in England. Wales, Scotland and Northern Ireland have their own rules.</p>
      <h2>When it's permitted development</h2>
      <p>An air-to-air heat pump on a house is usually permitted development when:</p>
      <ul>
        <li><strong>It provides heating.</strong> A system used only for cooling doesn't count as a heat pump, so it isn't covered by these rights. Nearly every modern split system can heat, which is why most installs qualify.</li>
        <li><strong>It meets the MCS 020(a) noise standard.</strong> This checks the noise of the outdoor unit at the nearest neighbour's window. The installer works it out from the unit's sound level and position.</li>
        <li><strong>The outdoor unit meets the size and position limits.</strong> These cover the size of the outdoor unit, how many units you have and where a unit can go on a wall that faces a road. The government relaxed several of them in 2025, so we check the current version for your home at the survey.</li>
        <li><strong>It's not on a pitched roof,</strong> or within 1 metre of the edge of a flat roof.</li>
      </ul>
      <p>The outdoor unit should also be removed once it's no longer needed, and sited to keep its effect on the look of the area and on neighbours as small as possible.</p>
      <h2>When you need permission or consent</h2>
      <ul>
        <li><strong>Listed buildings:</strong> you need listed building consent for an outdoor unit on the building or within its grounds.</li>
        <li><strong>Conservation areas and World Heritage Sites:</strong> there are stricter limits on where the outdoor unit can go, especially on walls and roofs that face a road.</li>
        <li><strong>Flats:</strong> a block made up only of flats is limited to one heat pump for the whole block under permitted development, with a smaller size limit. Anything more needs planning permission, and leaseholders normally need the freeholder's consent as well.</li>
        <li><strong>Businesses:</strong> commercial premises follow different rules. Check with the local planning authority.</li>
        <li><strong>Removed rights:</strong> some estates and new builds have had permitted development rights removed by an Article 4 direction or a planning condition. Your council can tell you.</li>
      </ul>
      <h2>Other things to check</h2>
      <ul>
        <li><strong>Neighbours:</strong> permitted development doesn't stop a noise complaint. A well-placed, correctly sized outdoor unit avoids most problems.</li>
        <li><strong>Covenants:</strong> some house deeds restrict what you can fix to the outside of the house.</li>
        <li><strong>Who fits it:</strong> by law the installer must hold F-Gas certification to work with the refrigerant.</li>
      </ul>
      <h2>Not sure about your home?</h2>
      <p>We check your house against these rules at the <a href="/get-a-quote">free survey</a>, before you commit to anything, and suggest an outdoor unit position that works. If your home needs an application, we'll tell you. For the official wording, see the <a href="https://www.planningportal.co.uk/permission/common-projects/heat-pumps/planning-permission-air-source-heat-pump/">Planning Portal heat pump guidance</a>.</p>
      <p>More about fitting air conditioning in a house is on our <a href="/services/domestic">home air conditioning</a> page.</p>
    `),
  },
];
