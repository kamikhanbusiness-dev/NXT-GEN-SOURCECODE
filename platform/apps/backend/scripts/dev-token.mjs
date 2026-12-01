// Mints a local HS256 Supabase-style access token (local/CI only; never in production).
// usage: node scripts/dev-token.mjs <user-uuid> [email]
import { SignJWT } from 'jose';
const [sub, email = 'dev@example.com'] = process.argv.slice(2);
const secret = new TextEncoder().encode(process.env.SUPABASE_JWT_SECRET);
if (!sub || !process.env.SUPABASE_JWT_SECRET) {
  console.error('usage: SUPABASE_JWT_SECRET=… node scripts/dev-token.mjs <uuid> [email]');
  process.exit(1);
}
const jwt = await new SignJWT({ email, role: 'authenticated', aud: 'authenticated' })
  .setProtectedHeader({ alg: 'HS256' })
  .setSubject(sub)
  .setIssuedAt()
  .setExpirationTime('8h')
  .sign(secret);
console.log(jwt);
