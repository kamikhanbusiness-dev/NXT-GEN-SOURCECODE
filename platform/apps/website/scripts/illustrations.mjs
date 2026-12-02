#!/usr/bin/env node
/**
 * Adds illustrations to the website's library (public/illustrations) so editors can pick them in the
 * admin portal (page block → Picture → Illustration library).
 *
 *   1. Download SVGs by hand from the source site (unDraw's licence does not allow scripted downloads):
 *        unDraw       https://undraw.co/illustrations   (free, commercial OK, no credit needed)
 *        Open Doodles https://opendoodles.com            (CC0)
 *        Open Peeps   https://www.openpeeps.com          (CC0)
 *        Humaaans     https://www.humaaans.com           (CC0)
 *        ManyPixels   https://www.manypixels.co/gallery  (free, commercial OK, no credit needed)
 *   2. Put them in apps/website/illustrations-inbox/ (name the files how you want them listed,
 *      e.g. "engineer-fixing-unit.svg"), optionally in a sub-folder named after the source ("undraw/").
 *   3. pnpm illustrations                → recolours, sanitises, registers, empties the inbox
 *      pnpm illustrations   -- --list    → shows what's in the library
 *      pnpm illustrations   -- --remove <name>
 *
 * Recolouring: each library's accent (unDraw #6c63ff, Open Doodles #ff5678) becomes the brand colour
 * (BRAND_COLOR env, default #3592cf). Open Peeps and Humaaans are left as drawn.
 * Sanitising: scripts, event handlers, <foreignObject>, external references and comments are removed,
 * because the files are served from the website's own domain.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const inbox = join(root, 'illustrations-inbox');
const outDir = join(root, 'public', 'illustrations');
const manifestPath = join(outDir, 'manifest.json');
const BRAND = (process.env.BRAND_COLOR ?? '#3592cf').toLowerCase();
/** Each library's accent colour, swapped for the brand colour (line work, ink and skin tones are kept). */
const ACCENTS = { undraw: ['#6c63ff'], manypixels: ['#6c63ff'], opendoodles: ['#ff5678'] };
const MAX_BYTES = 400 * 1024;

const SOURCES = {
  undraw: { name: 'unDraw', url: 'https://undraw.co', license: 'unDraw licence (free, no attribution)' },
  opendoodles: { name: 'Open Doodles', url: 'https://opendoodles.com', license: 'CC0' },
  openpeeps: { name: 'Open Peeps', url: 'https://www.openpeeps.com', license: 'CC0' },
  humaaans: { name: 'Humaaans', url: 'https://www.humaaans.com', license: 'CC0' },
  manypixels: { name: 'ManyPixels', url: 'https://www.manypixels.co/gallery', license: 'ManyPixels licence (free, no attribution)' },
};

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/\.svg$/, '')
    .replace(/^undraw[_-]/, '')
    .replace(/_(?=[a-z0-9]{4,6}$)(?=[a-z]*\d)[a-z0-9]{4,6}$/, '') // unDraw's random suffix (has a digit): undraw_fixing_bugs_w7gi.svg
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
const title = (s) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

function loadManifest() {
  if (!existsSync(manifestPath)) return { brandColor: BRAND, items: [] };
  return JSON.parse(readFileSync(manifestPath, 'utf8'));
}
function saveManifest(m) {
  m.items.sort((a, b) => a.name.localeCompare(b.name));
  m.brandColor = BRAND;
  writeFileSync(manifestPath, `${JSON.stringify(m, null, 2)}\n`);
}

/** Removes anything executable or external; keeps shapes, paths, gradients and text. */
export function sanitize(svg) {
  let s = svg
    .replace(/<\?xml[^>]*>/gi, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script[^>]*\/>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, '')
    .replace(/<(iframe|embed|object|audio|video|animate|set|handler|listener)\b[\s\S]*?(<\/\1\s*>|\/>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:xlink:)?href\s*=\s*("|')\s*(?!#)[^"']*\1/gi, '') // only in-document references (#id) survive
    .replace(/javascript:/gi, '')
    .replace(/url\(\s*(['"]?)(?!#)[^)]*\1\s*\)/gi, 'none');
  if (!/^\s*<svg[\s>]/i.test(s)) throw new Error('not an SVG file');
  return s.trim();
}

/** Responsive: drop fixed width/height (keep viewBox), make sure there is a viewBox. */
export function responsive(svg) {
  return svg.replace(/<svg\b([^>]*)>/i, (_m, attrs) => {
    let a = attrs;
    const w = /\swidth\s*=\s*"([\d.]+)(px)?"/i.exec(a)?.[1];
    const h = /\sheight\s*=\s*"([\d.]+)(px)?"/i.exec(a)?.[1];
    if (!/viewBox/i.test(a) && w && h) a += ` viewBox="0 0 ${w} ${h}"`;
    a = a.replace(/\s(width|height)\s*=\s*"[^"]*"/gi, '');
    if (!/role=/.test(a)) a += ' role="img"';
    return `<svg${a}>`;
  });
}

export function recolor(svg, source) {
  let out = svg;
  let hit = false;
  for (const c of ACCENTS[source] ?? []) {
    const re = new RegExp(c, 'gi');
    if (re.test(out)) {
      hit = true;
      out = out.replace(re, BRAND);
    }
  }
  return { svg: out, recoloured: hit };
}

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : f.toLowerCase().endsWith('.svg') ? [p] : [];
  });
}

function ingest() {
  mkdirSync(outDir, { recursive: true });
  mkdirSync(inbox, { recursive: true });
  const manifest = loadManifest();
  const list = files(inbox);
  if (!list.length) {
    console.log(`Nothing to add. Put SVG files in ${relative(process.cwd(), inbox)}/ (optionally in a folder per source, e.g. undraw/).`);
    return;
  }
  let added = 0;
  for (const file of list) {
    const rel = relative(inbox, file);
    const folder = rel.includes('/') ? rel.split('/')[0].toLowerCase().replace(/[^a-z]/g, '') : 'undraw';
    const source = SOURCES[folder] ? folder : 'undraw';
    try {
      if (statSync(file).size > MAX_BYTES) throw new Error(`larger than ${MAX_BYTES / 1024} KB`);
      const name = slug(basename(file));
      if (!name) throw new Error('could not make a name from the file name');
      const { svg, recoloured } = recolor(responsive(sanitize(readFileSync(file, 'utf8'))), source);
      writeFileSync(join(outDir, `${name}.svg`), `${svg}\n`);
      const entry = {
        name,
        title: title(name),
        source: SOURCES[source].name,
        sourceUrl: SOURCES[source].url,
        license: SOURCES[source].license,
        recoloured,
        addedAt: new Date().toISOString().slice(0, 10),
      };
      manifest.items = manifest.items.filter((i) => i.name !== name).concat(entry);
      rmSync(file);
      added++;
      console.log(`✓ ${name}  (${SOURCES[source].name}${recoloured ? `, recoloured to ${BRAND}` : ''})`);
    } catch (e) {
      console.error(`✗ ${rel}: ${e.message}`);
    }
  }
  saveManifest(manifest);
  console.log(`\n${added} added · ${manifest.items.length} in the library. Commit public/illustrations and deploy the website.`);
}

const args = process.argv.slice(2);
if (args[0] === '--list') {
  const m = loadManifest();
  console.log(m.items.length ? m.items.map((i) => `${i.name.padEnd(40)} ${i.source}`).join('\n') : 'The library is empty.');
} else if (args[0] === '--remove' && args[1]) {
  const m = loadManifest();
  m.items = m.items.filter((i) => i.name !== args[1]);
  rmSync(join(outDir, `${args[1]}.svg`), { force: true });
  saveManifest(m);
  console.log(`Removed ${args[1]}. Pages that still use it show nothing in its place until you pick another.`);
} else if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  ingest();
}
