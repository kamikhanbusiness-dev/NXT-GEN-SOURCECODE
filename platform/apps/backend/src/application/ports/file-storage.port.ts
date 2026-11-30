/** Object storage (Supabase Storage). Clients only ever get short-lived signed URLs. */
export interface FileStorage {
  readonly enabled: boolean;
  signedUpload(bucket: string, path: string): Promise<{ uploadUrl: string; token: string }>;
  signedDownload(bucket: string, path: string, expiresInSeconds: number): Promise<string>;
  info(bucket: string, path: string): Promise<{ size: number; mime: string } | null>;
  publicUrl(bucket: string, path: string): string;
}
