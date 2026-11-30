/**
 * BUSINESS-RULES #12. Cheap, explainable heuristics. Score ≥ threshold marks the review as spam
 * (kept, but out of the moderation queue). Reasons are stored so moderators can see why.
 */
export const SPAM_THRESHOLD = 0.7;

const BLOCKED = ['viagra', 'casino', 'crypto', 'bitcoin', 'loan', 'seo services', 'backlinks', 'forex', 'porn'];

export function scoreSpam(input: {
  body: string;
  title?: string;
  authorName: string;
  recentFromSameIp: number;
  filledInMs?: number;
}): { score: number; reasons: string[] } {
  const text = `${input.title ?? ''} ${input.body}`.toLowerCase();
  const reasons: string[] = [];
  let score = 0;

  const links = (text.match(/https?:\/\/|www\./g) ?? []).length;
  if (links >= 1) {
    score += 0.3;
    reasons.push(`${links} link(s)`);
  }
  if (links >= 3) {
    score += 0.3;
  }
  const hits = BLOCKED.filter((w) => text.includes(w));
  if (hits.length) {
    score += 0.5;
    reasons.push(`blocked words: ${hits.join(', ')}`);
  }
  if (input.recentFromSameIp >= 3) {
    score += 0.4;
    reasons.push(`${input.recentFromSameIp} reviews from this IP in 24h`);
  }
  if (/(.)\1{6,}/.test(text)) {
    score += 0.2;
    reasons.push('repeated characters');
  }
  const letters = input.body.replace(/[^a-z]/gi, '');
  if (letters.length > 20 && letters === letters.toUpperCase()) {
    score += 0.15;
    reasons.push('all caps');
  }
  if (/https?:|www\./i.test(input.authorName)) {
    score += 0.5;
    reasons.push('link in name');
  }
  if (input.filledInMs !== undefined && input.filledInMs < 3000) {
    score += 0.4;
    reasons.push('submitted too fast');
  }

  return { score: Math.min(1, Math.round(score * 1000) / 1000), reasons };
}
