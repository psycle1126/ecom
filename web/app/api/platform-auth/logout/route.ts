import {NextRequest, NextResponse} from 'next/server';
import {db} from '../../../../lib/db';
import {digest, sessionCookie} from '../../../../lib/platform-auth';

export async function POST(request: NextRequest) {
  const token = request.cookies.get(sessionCookie)?.value;
  if (token && /^[0-9a-f]{64}$/.test(token)) {
    await db()`DELETE FROM private.platform_sessions WHERE token_hash = ${digest(token)}`;
  }
  const response = NextResponse.redirect(new URL('/login', request.url), 303);
  response.cookies.delete(sessionCookie);
  return response;
}

