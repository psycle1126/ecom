import {NextRequest, NextResponse} from 'next/server';
import {getPlatformUser, sessionCookie} from './platform-auth';

export async function sunnyOwner(request: NextRequest) {
  const owner = process.env.SUNNY_OWNER_USERNAME;
  if (!owner) return null;
  const user = await getPlatformUser(request.cookies.get(sessionCookie)?.value);
  return user?.role === 'MASTER' && user.username === owner ? user : null;
}

export function sunnyJson(body: unknown, status = 200) {
  return NextResponse.json(body, {status, headers: {'Cache-Control': 'private, no-store'}});
}
