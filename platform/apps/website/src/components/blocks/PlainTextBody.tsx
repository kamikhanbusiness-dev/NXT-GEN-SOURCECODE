import { Icon } from "@/components/ui/icon";

type DescPart = { kind: "h3"; text: string } | { kind: "ul"; items: string[] } | { kind: "p"; text: string };

/**
 * Long text from the Hub (service descriptions, town page copy), as plain text: a line starting "### " is a
 * subheading, consecutive lines starting "- " are a bullet list, and other text forms paragraphs (a blank line
 * starts a new one).
 */
export function parsePlainText(text: string): DescPart[] {
  const parts: DescPart[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) parts.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) flush();
    else if (line.startsWith("### ")) {
      flush();
      parts.push({ kind: "h3", text: line.slice(4) });
    } else if (line.startsWith("- ")) {
      flush();
      const last = parts.at(-1);
      if (last?.kind === "ul") last.items.push(line.slice(2));
      else parts.push({ kind: "ul", items: [line.slice(2)] });
    } else para.push(line);
  }
  flush();
  return parts;
}

export function PlainTextBody({ text }: { text: string }) {
  return (
    <>
      {parsePlainText(text).map((part, i) =>
        part.kind === "h3" ? (
          <h3 key={i} className="pt-4 font-display text-2xl font-bold tracking-tight text-navy-900 sm:text-[1.75rem]">
            {part.text}
          </h3>
        ) : part.kind === "ul" ? (
          <ul key={i} className="space-y-2.5">
            {part.items.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <Icon name="check" className="mt-1.5 size-4 shrink-0 text-secondary" strokeWidth={3} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>{part.text}</p>
        ),
      )}
    </>
  );
}

/** First paragraph of plain text (blank-line separated), for summaries and heroes. */
export const firstParagraph = (text: string) => text.split(/\n\s*\n/)[0].trim();

/** Everything after the first paragraph. */
export const afterFirstParagraph = (text: string) => text.split(/\n\s*\n/).slice(1).join("\n\n").trim();
