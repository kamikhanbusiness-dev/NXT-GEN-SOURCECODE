import sanitizeHtml from 'sanitize-html';
import type { Block, PageDocument } from '@nxtgen/shared-types';

/**
 * Allow-list sanitiser for rich text from the editor. Anything not listed is removed, including
 * scripts, event handlers, inline styles, iframes and javascript: URLs, so stored XSS is impossible
 * even if someone calls the API directly.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p',
    'br',
    'strong',
    'b',
    'em',
    'i',
    'u',
    's',
    'a',
    'ul',
    'ol',
    'li',
    'h2',
    'h3',
    'h4',
    'blockquote',
    'code',
    'pre',
    'hr',
  ],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowProtocolRelative: false,
  transformTags: {
    b: 'strong',
    i: 'em',
    // External links open safely; internal links stay plain.
    a: (tagName, attribs) => {
      const href = attribs.href ?? '#';
      const external = /^https?:\/\//i.test(href);
      const out: sanitizeHtml.Attributes = external ? { href, target: '_blank', rel: 'noopener noreferrer' } : { href };
      return { tagName, attribs: out };
    },
  },
  // Drop empty paragraphs the editor leaves behind.
  exclusiveFilter: (frame) => frame.tag === 'p' && !frame.text.trim() && !frame.mediaChildren.length,
};

export const sanitizeRichText = (html: string): string => sanitizeHtml(html ?? '', OPTIONS).trim();

/** Sanitises every rich-text field of every block in a page document. */
export function sanitizePageDocument(doc: PageDocument): PageDocument {
  return { ...doc, blocks: doc.blocks.map(sanitizeBlock) };
}

function sanitizeBlock(block: Block): Block {
  if ('body' in block && typeof block.body === 'string') return { ...block, body: sanitizeRichText(block.body) };
  return block;
}
