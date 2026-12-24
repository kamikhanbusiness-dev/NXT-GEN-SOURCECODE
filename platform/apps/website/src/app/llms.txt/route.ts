import { getAreas, getPosts, getProjects, getServices, getSite } from "@/lib/cms/queries";

/**
 * /llms.txt (llmstxt.org): a plain-Markdown map of the site for AI assistants and agents. Built from the CMS, so it
 * lists exactly what the site publishes: services, indexable town pages, the price guide, published guides and real jobs. Optional for
 * search (Google ignores it); cheap to keep accurate this way.
 */
export async function GET() {
  const [site, services, areas, projects, posts] = await Promise.all([getSite(), getServices(), getAreas(), getProjects(), getPosts(48)]);
  const url = (path: string) => `${site.url}${path}`;
  const lines = [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    `Phone: ${site.phone}`,
    `Email: ${site.email}`,
    `Based in: ${[site.address.locality, site.address.region].filter(Boolean).join(", ")}`,
    "",
    "## Services",
    "",
    ...services.map((s) => `- [${s.name}](${url(`/services/${s.slug}`)}): ${s.summary}`),
    "",
    "## Prices and quotes",
    "",
    `- [Air conditioning cost guide](${url("/air-conditioning-cost")}): installed prices and what changes them`,
    `- [Instant quote estimator](${url("/get-a-quote")}): an estimated price range in about two minutes; the fixed price follows a free survey`,
    `- [Contact](${url("/contact")})`,
    "",
    "## Areas covered",
    "",
    `- [All areas](${url("/areas")})`,
    ...areas.filter((a) => !a.noindex).map((a) => `- [${a.name}](${url(`/areas/${a.slug}`)})`),
    "",
    ...(posts.items.length
      ? ["## Guides", "", ...posts.items.map((p) => `- [${p.title}](${url(`/blog/${p.slug}`)}): ${p.excerpt}`), ""]
      : []),
    "## Recent jobs",
    "",
    ...projects.map((p) => `- [${p.title}${p.location ? `, ${p.location}` : ""}](${url(`/our-work/${p.slug}`)})${p.systemDetails ? `: ${p.systemDetails}` : ""}`),
    "",
    "## Optional",
    "",
    `- [About](${url("/about")})`,
    `- [Our work](${url("/our-work")})`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
