/** Recipient-agnostic notification sender used by the outbox worker. */
export interface Notifier {
  send(message: { to: string; subject: string; text: string; html?: string; replyTo?: string }): Promise<void>;
}
