/**
 * Longer service-page copy and per-service FAQs (SEO audit, 24 Dec 2026: the five service pages had 139–216 words,
 * no FAQs and no proof). Appended after each service's existing `body` (content.ts) as more paragraphs.
 *
 * Only facts already published on the site, facts from the real jobs on /our-work, and general rules (F-Gas, how
 * the equipment works). Nothing the owner still has to confirm (see the audit's TO CONFIRM list): no new figures,
 * lead times, accreditations or contract terms.
 *
 * Format (rendered by app/services/[slug]/page.tsx): paragraphs split by a blank line; "### " starts a subheading;
 * a paragraph made only of "- " lines is a bullet list.
 */
export const servicePages: Record<string, { more: string; faqs: { q: string; a: string }[] }> = {
  installation: {
    more: `### How an installation works
- Get an instant estimate online in about two minutes, before you give us any details.
- Free survey: we measure each room, look at the windows, insulation and sun, and agree where the indoor and outdoor units will go.
- Your fixed price in writing, so you know the cost before any work starts.
- Installation day: the indoor unit goes up, the pipework and cable run to the outdoor unit, and the system is pressure-tested before it is filled and switched on.
- Handover: we show you the controls and explain what the manufacturer's warranty covers.

### What affects the price
- The size of unit each room needs, which depends on its size, glazing and how much sun it gets.
- The brand and model you choose.
- How far apart the indoor and outdoor units are, and the route the pipework has to take.
- Where the outdoor unit goes: on the ground, on a wall bracket or higher up the wall.
- How many rooms: a multi-split runs several indoor units from one outdoor unit.

### Systems we fit
Wall-mounted split systems for single rooms, multi-splits for several rooms, and ducted or ceiling cassette systems where you would rather not see the units, which suits offices and shops. Most of the recent jobs below are Samsung wall-mounted systems in bedrooms, lofts and living rooms around Nottingham, Hucknall, West Bridgford and Newark.`,
    faqs: [
      {
        q: 'How long does an air conditioning installation take?',
        a: "Most single-room installs are finished in a day. Multi-room and commercial systems usually take two to four days. You'll get a clear timeline at the survey.",
      },
      {
        q: 'Where does the outdoor unit go?',
        a: 'On the ground on a stand or pad, or on a wall bracket. It needs space for air to flow around it and a sensible pipe route to the indoor unit, and we agree the spot with you at the survey. On recent jobs we have put outdoor units on a patio, on brackets above a shed roof and high under the eaves.',
      },
      {
        q: 'Can the same system heat my home in winter?',
        a: 'Yes. Every system we install can run in reverse, heating the room in winter as well as cooling it in summer.',
      },
      {
        q: 'Who is allowed to install air conditioning?',
        a: 'By law, anyone who installs air conditioning or works on its refrigerant must hold F-Gas certification. You are welcome to ask to see certification details before any work is booked.',
      },
    ],
  },

  domestic: {
    more: `### The rooms we are asked about most
- Bedrooms that stay too warm to sleep in on summer nights.
- Loft conversions, which heat up fastest because they sit right under the roof. We fitted Samsung air conditioning in a loft bedroom in West Bridgford.
- Awkward rooms: we have fitted indoor units under a sloped ceiling in Woodthorpe and above a picture rail in a Nottingham home.
- Home offices, conservatories and extensions.

### Heating as well as cooling
Home air conditioning is an air-to-air heat pump. In summer it moves heat out of the room; in winter it runs in reverse and moves heat in. Because it moves heat rather than making it, it gives out more heat than the electricity it uses, which is why it costs far less to run than a plug-in heater.

### A tidy job
The pipework runs in trunking chosen to suit the wall: white indoors, and black outside where it needs to match the downpipes, as on our job in Claypole near Newark. The outdoor unit goes where it is out of the way, such as on a bracket under the eaves, as we did in Edwalton.`,
    faqs: [
      {
        q: 'Is air conditioning noisy in a bedroom?',
        a: 'Modern indoor units have a quiet or night mode for sleeping, and we place the outdoor unit away from bedroom windows where we can. Ask us at the survey about the noise level of the model you are considering.',
      },
      {
        q: 'Can one outdoor unit serve more than one room?',
        a: 'Yes. A multi-split system runs two or more indoor units from a single outdoor unit, so you can cool several bedrooms without several units on the outside wall.',
      },
      {
        q: 'Is air conditioning worth it for a loft conversion?',
        a: 'Lofts are usually the hottest rooms in the house in summer, so they are where air conditioning makes the biggest difference. It also heats the room in winter, which helps if the loft is hard to heat from the main system.',
      },
      {
        q: 'Do I need planning permission for home air conditioning?',
        a: "Usually not, for a house in England, if the system heats as well as cools and the outdoor unit meets the MCS 020(a) noise standard and the size and position limits. Listed buildings need consent, and in a conservation area the outdoor unit can't go on a wall or roof that faces a road. We check this at the survey.",
      },
      {
        q: 'Is air conditioning the same as an air-to-air heat pump?',
        a: 'Yes. A modern split air conditioner is an air-to-air heat pump: it moves heat out of the room in summer and into it in winter, using electricity. It is not the same as an air-to-water heat pump, which feeds radiators and hot water, and the Boiler Upgrade Scheme grant does not cover air-to-air systems.',
      },
    ],
  },

  commercial: {
    more: `### Spaces we fit air conditioning in
- Offices and meeting rooms.
- Shops and showrooms.
- Restaurants, cafés and kitchens.
- Server and comms rooms that need cooling all year round.

### Choosing the right system
Ceiling cassettes sit flush in a suspended ceiling and spread air in four directions, so they suit open-plan offices and shops. Ducted systems hide everything above the ceiling with only grilles on show. Wall-mounted units are the simplest option for a single office or a small comms room. We recommend a system after surveying the space, how many people use it and what equipment gives off heat.

### Leak checks and records
Under the F-Gas regulations, larger systems must be checked for refrigerant leaks at set intervals, and the business must keep records of those checks. We carry out leak checks and keep the service records for you.`,
    faqs: [
      {
        q: 'What type of air conditioning suits an office or shop?',
        a: 'Ceiling cassettes are the most common choice for open-plan offices and shops with a suspended ceiling. Ducted systems suit spaces where you want nothing on show, and wall-mounted units suit single offices and small rooms. We recommend one after a survey.',
      },
      {
        q: 'How much does commercial air conditioning cost?',
        a: 'A ceiling cassette system starts from £2,200 installed. The price depends on the size of the space, the number of units and the pipe routes, and you get a fixed price in writing after a free survey.',
      },
      {
        q: 'Does commercial air conditioning need leak checks?',
        a: 'Larger systems must be leak-checked at set intervals under the F-Gas regulations, with records kept. How often depends on how much refrigerant the system holds. We can tell you what applies to your system.',
      },
    ],
  },

  servicing: {
    more: `### What a service includes
- Filters and coils cleaned.
- Anti-bacterial treatment.
- Refrigerant pressures checked.
- A written report on how the system is performing.

### How often to service
Once a year suits most homes. Systems that run hard, such as in shops, kitchens or server rooms, may need more frequent visits. Many manufacturers' warranties expect regular servicing, so check your warranty terms.

### Signs your system needs a service
- A musty smell when it starts up.
- Weaker airflow, or it takes longer to cool the room.
- Water dripping from the indoor unit.
- It sounds louder than it used to.`,
    faqs: [
      {
        q: 'How often should air conditioning be serviced?',
        a: 'Once a year for most homes. Systems that run for long hours, such as in shops, kitchens and server rooms, may need servicing more often.',
      },
      {
        q: 'Does servicing affect my warranty?',
        a: 'It can. Many manufacturers expect regular servicing as a condition of the warranty, so check the terms that came with your system. You get a written report after each service as a record.',
      },
      {
        q: 'Can I clean the filters myself?',
        a: "Yes. The filters slide out of the indoor unit and can be rinsed and dried, which is worth doing every few weeks when it's in heavy use. A service goes further: it cleans the coils, treats the system and checks the refrigerant.",
      },
    ],
  },

  repairs: {
    more: `### Common faults
- Not cooling or heating properly: often a refrigerant leak, blocked filters or dirty coils.
- Water dripping from the indoor unit: usually a blocked condensate drain.
- A fault code flashing on the unit or remote.
- Ice on the pipework or the indoor unit.
- Rattling, buzzing or other new noises.

### Before you call
- Check the remote is set to cool or heat, and change its batteries.
- Check the isolator switch near the outdoor unit and the fuse or breaker.
- Take out and rinse the filters if they are dusty.
- Note any fault code shown, and the make and model if you can see them.

### How a repair visit works
We diagnose the fault on the first visit and tell you what's wrong and what the repair will cost before any further work. If there is a refrigerant leak we find and fix it before re-gassing, because topping up a leaking system only loses the refrigerant again.`,
    faqs: [
      {
        q: 'Why is my air conditioning not cooling?',
        a: 'The most common causes are blocked filters, dirty coils, a refrigerant leak or a faulty sensor. Check the remote mode and clean the filters first; if it still isn’t cooling, book a repair.',
      },
      {
        q: 'Why is water dripping from my indoor unit?',
        a: 'Usually the condensate drain is blocked, so water that should drain away overflows from the unit. It can also happen when the filters are very dirty. Switch it off and book a repair to avoid damage to the wall or floor.',
      },
      {
        q: 'Do you repair systems you didn’t install?',
        a: 'Yes. We diagnose and repair all major brands, whoever installed the system.',
      },
      {
        q: 'Can you re-gas my air conditioning?',
        a: 'Yes, once the leak has been found and fixed. Air conditioning is a sealed system, so if it needs refrigerant there is a leak somewhere, and re-gassing without fixing it only wastes the refrigerant.',
      },
      {
        q: 'My air con is showing a fault code. What should I do?',
        a: 'Write down the code and the brand and model (on a label on the side of the indoor unit), switch the system off and give us those details when you call. The code helps us work out where to start. Don’t keep resetting a system that shows the same code again.',
      },
    ],
  },
};
