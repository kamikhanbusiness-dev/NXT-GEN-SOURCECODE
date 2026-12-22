import { Fragment, type ReactNode } from "react";
import Link from "next/link";

/** Phrases in CMS consent wording that link to the legal pages (Website → Pages). */
const LEGAL_LINKS: [RegExp, string][] = [
  [/privacy policy|privacy notice/i, "/privacy-policy"],
  [/terms (?:&|and) conditions|terms of use/i, "/terms"],
  [/cookie policy/i, "/cookie-policy"],
];
const PATTERN = new RegExp(LEGAL_LINKS.map(([re]) => `(${re.source})`).join("|"), "gi");

/** Consent text with "privacy policy", "terms & conditions" and "cookie policy" turned into links. */
export function withLegalLinks(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const href = LEGAL_LINKS.find(([re]) => re.test(m[0]))![1];
    parts.push(text.slice(last, m.index));
    parts.push(
      <Link key={m.index} href={href} target="_blank" className="font-semibold text-accent-700 underline">
        {m[0]}
      </Link>,
    );
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}
