import {NextRequest, NextResponse} from 'next/server';
import {db} from '../../../../lib/db';
import {digest, getPlatformUser, minPasswordLength, passwordHash, sessionCookie, verifyPassword} from '../../../../lib/platform-auth';

export async function POST(request: NextRequest) {
  const token = request.cookies.get(sessionCookie)?.value;
  const user = await getPlatformUser(token);
  const response = (path: string) => NextResponse.redirect(new URL(path, request.url), 303);
  if (!user || !token) return response('/login');
  const form = await request.formData().catch(() => null);
  const current = String(form?.get('current') ?? '');
  const next = String(form?.get('next') ?? '');
  if (current.length > 128 || next.length < minPasswordLength(user.role) || next.length > 128 || current === next) return response('/?password=error');
  const changed = await db().begin(async tx => {
    const [record] = await tx`
      SELECT u.password_hash FROM private.platform_users u
      JOIN private.platform_sessions s ON s.user_id = u.id
      WHERE u.id = ${user.id} AND u.active AND s.token_hash = ${digest(token)} AND s.expires_at > now()
      FOR UPDATE OF u
    `;
    if (!record || !await verifyPassword(current, String(record.password_hash))) return false;
    const hash = await passwordHash(next);
    await tx`UPDATE private.platform_users SET password_hash = ${hash} WHERE id = ${user.id}`;
    await tx`DELETE FROM private.platform_sessions WHERE user_id = ${user.id}`;
    return true;
  });
  if (!changed) return response('/?password=error');
  const result = response('/login');
  result.cookies.delete(sessionCookie);
  return result;
}

