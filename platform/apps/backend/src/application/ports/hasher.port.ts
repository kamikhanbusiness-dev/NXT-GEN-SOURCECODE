export interface Hasher {
  /** Salted SHA-256 for IPs (privacy). */
  hashIp(ip: string | undefined): string | null;
  /** SHA-256 for opaque tokens (booking manage links). */
  hashToken(token: string): string;
  randomToken(): string;
}
