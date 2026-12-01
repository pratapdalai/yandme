import QRCode from 'qrcode';

import { db } from '@/db/client';
import { adminUsers } from '@/db/schema';
import { eq } from 'drizzle-orm';

import { site } from '@/config/site';
import { getSessionUser } from '@/lib/admin-session';
import { open } from '@/lib/secret-box';
import { otpauthUri } from '@/lib/totp';

/* ==================================================================
 *  GET /admin/security/qr
 *  ------------------------------------------------------------------
 *  The QR code for the signed-in user's own authenticator secret.
 *
 *  Takes NO parameters, deliberately. The obvious design - pass the
 *  otpauth:// URI in the query string and render it - would turn this
 *  into a QR generator for arbitrary text hosted on the shop's own
 *  domain. "Scan this code from yandm.in" is a convincing thing to
 *  put in a phishing email, and we would be hosting it.
 *
 *  So the secret is read from the session's own row instead. There is
 *  no input to abuse.
 * ================================================================== */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return new Response('Not signed in', { status: 401 });
  }

  const [row] = await db
    .select({ secret: adminUsers.totpSecret })
    .from(adminUsers)
    .where(eq(adminUsers.id, user.id))
    .limit(1);

  const secret = open(row?.secret);
  if (!secret) {
    return new Response('No setup in progress', { status: 404 });
  }

  const svg = await QRCode.toString(
    otpauthUri({ secret, account: user.email, issuer: site.name }),
    { type: 'svg', margin: 1, errorCorrectionLevel: 'M' },
  );

  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      /* Never cached, anywhere. This image is one half of a shared
       * secret; a copy in a proxy or a CDN is a copy of that secret. */
      'Cache-Control': 'no-store, max-age=0',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
