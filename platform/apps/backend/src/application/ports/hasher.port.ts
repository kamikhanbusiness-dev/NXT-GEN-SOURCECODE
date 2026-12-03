export interface Hasher {
  /** Salted SHA-256 for IPs (privacy). */
  hashIp(ip: string | undefined): string | null;
}
