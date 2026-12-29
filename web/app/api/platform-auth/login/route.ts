import {randomBytes} from 'node:crypto';
import {NextRequest, NextResponse} from 'next/server';
import {db} from '../../../../lib/db';
import {digest, sessionCookie, sessionSeconds, usernamePattern, verifyPassword} from '../../../../lib/platform-auth';

export async function POST(request: NextRequest) {
  const redirect = (path: string) => NextResponse.redirect(new URL(path, request.url), 303);
  const form = await request.formData().catch(() => null);
  const sunny = form?.get('assistant') === 'sunny';
  const failure = (error: number) => redirect('/login?error='+error+(sunny?'&assistant=sunny':''));
  const username = String(form?.get('username') ?? '').trim().toLowerCase();
  const password = String(form?.get('password') ?? '');
  if (!usernamePattern.test(username) || password.length < 8 || password.length > 128) return failure(1);

  const sql = db();
  const token = randomBytes(32).toString('hex');
  try {
    const authenticated = await sql.begin(async tx => {
      const [user] = await tx`
        SELECT id, password_hash, active FROM private.platform_users WHERE username = ${username} FOR UPDATE
      `;
      if (!user?.active) return false;
      const [attempt] = await tx`
        SELECT failures, locked_until > now() AS locked FROM private.platform_login_attempts WHERE username = ${username}
      `;
      if (attempt?.locked) return false;
      if (!await verifyPassword(password, String(user.password_hash))) {
        await tx`
          INSERT INTO private.platform_login_attempts (username, failures, locked_until) VALUES (${username}, 1, null)
          ON CONFLICT (username) DO UPDATE SET
            failures = CASE WHEN platform_login_attempts.locked_until IS NOT NULL THEN 1 ELSE platform_login_attempts.failures + 1 END,
            locked_until = CASE WHEN platform_login_attempts.locked_until IS NULL AND platform_login_attempts.failures >= 4
              THEN now() + interval '15 minutes' ELSE null END
        `;
        return false;
      }
      await tx`DELETE FROM private.platform_login_attempts WHERE username = ${username}`;
      await tx`DELETE FROM private.platform_sessions WHERE user_id = ${user.id} AND expires_at <= now()`;
      await tx`
        INSERT INTO private.platform_sessions (token_hash, user_id, expires_at)
        VALUES (${digest(token)}, ${user.id}, now() + ${sessionSeconds} * interval '1 second')
      `;
      return true;
    });
    if (!authenticated) return failure(1);
    const response = redirect(sunny?'/?assistant=sunny':'/');
    response.cookies.set(sessionCookie, token, {httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: sessionSeconds});
    return response;
  } catch {
    return failure(2);
  }
}

