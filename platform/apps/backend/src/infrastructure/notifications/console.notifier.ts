import { Injectable, Logger } from '@nestjs/common';
import type { Notifier } from '../../application/ports/notifier.port';

// ---------------------------------------------------------------------------
// Notifiers
// ---------------------------------------------------------------------------

@Injectable()
export class ConsoleNotifier implements Notifier {
  private readonly log = new Logger('Notifier');
  async send(m: { to: string; subject: string; text: string }): Promise<void> {
    this.log.log(`[email:dev] to=${m.to} subject="${m.subject}"\n${m.text}`);
  }
}
