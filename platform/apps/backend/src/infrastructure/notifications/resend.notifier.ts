import { Logger } from '@nestjs/common';
import type { Notifier } from '../../application/ports/notifier.port';

/** Resend over plain fetch (no SDK). */
export class ResendNotifier implements Notifier {
  private readonly log = new Logger(ResendNotifier.name);

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(m: { to: string; subject: string; text: string; html?: string; replyTo?: string }): Promise<void> {
    const body: Record<string, unknown> = {
      from: this.from,
      to: [m.to],
      subject: m.subject,
      text: m.text,
    };
    if (m.html) body.html = m.html;
    if (m.replyTo) body.reply_to = m.replyTo;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json().catch(() => null)) as { id?: string } | null;
    this.log.log(`sent "${m.subject}" → ${m.to}${data?.id ? ` (${data.id})` : ''}`);
  }
}
