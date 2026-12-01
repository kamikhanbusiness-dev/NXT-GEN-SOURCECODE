export interface ReviewStore {
  recentFromIp(ipHash: string, sinceHours: number): Promise<number>;
  insertPublic(r: {
    authorName: string;
    authorEmail: string | null;
    authorLocation: string;
    rating: number;
    title: string;
    body: string;
    serviceId: string | null;
    isSpam: boolean;
    spamScore: number;
    spamReasons: string[];
    ipHash: string | null;
  }): Promise<{ id: string }>;
}
