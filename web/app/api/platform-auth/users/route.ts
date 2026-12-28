import {NextRequest, NextResponse} from 'next/server';
import {db} from '../../../../lib/db';
import {getPlatformUser, minPasswordLength, passwordHash, sessionCookie, usernamePattern} from '../../../../lib/platform-auth';

const error = (message: string, status: number) => NextResponse.json({error: message}, {status});
async function master(request: NextRequest) {
  const user = await getPlatformUser(request.cookies.get(sessionCookie)?.value);
  return user?.role === 'MASTER' ? user : null;
}

export async function GET(request: NextRequest) {
  if (!await master(request)) return error('마스터 권한이 필요합니다.', 403);
  const users = await db()`SELECT username, name, role, email, active FROM private.platform_users ORDER BY username`;
  return NextResponse.json({users});
}

export async function POST(request: NextRequest) {
  if (!await master(request)) return error('마스터 권한이 필요합니다.', 403);
  const data = await request.json().catch(() => null);
  const username = String(data?.username ?? '').trim().toLowerCase();
  const name = String(data?.name ?? '').trim();
  const email = String(data?.email ?? '').trim().toLowerCase();
  const password = typeof data?.password === 'string' ? data.password : '';
  const role = data?.role;
  if (!usernamePattern.test(username) || !name || name.length > 100 || email.length > 254 ||
      (email && !/^[^\s@]+@pharmcle\.com$/.test(email)) ||
      (role !== 'ADMIN' && role !== 'BRONZE') || password.length < minPasswordLength(role) || password.length > 128) {
    return error('아이디, 이름, 회사 이메일, 권한과 역할별 최소 길이(브론즈 8자, 관리자 12자)의 비밀번호를 확인해 주세요.', 400);
  }
  const hash = await passwordHash(password);
  const created = await db().begin(async tx => {
    await tx`LOCK TABLE private.platform_users IN SHARE ROW EXCLUSIVE MODE`;
    return tx`
      INSERT INTO private.platform_users (id, username, password_hash, name, email, role)
      SELECT COALESCE(MAX(id), 0) + 1, ${username}, ${hash}, ${name}, ${email}, ${role} FROM private.platform_users
      ON CONFLICT (username) DO NOTHING RETURNING username
    `;
  });
  return created.length ? NextResponse.json({ok: true}, {status: 201}) : error('이미 등록된 아이디입니다.', 409);
}

export async function PATCH(request: NextRequest) {
  if (!await master(request)) return error('마스터 권한이 필요합니다.', 403);
  const data = await request.json().catch(() => null);
  const username = data?.username;
  const active = data?.active;
  const role = data?.role;
  if (typeof username !== 'string' || !usernamePattern.test(username) || typeof active !== 'boolean' || !['ADMIN', 'BRONZE'].includes(role)) {
    return error('계정과 권한을 확인해 주세요.', 400);
  }
  const newPassword = typeof data?.newPassword === 'string' ? data.newPassword : '';
  const nextHash = role === 'ADMIN' && newPassword.length >= 12 && newPassword.length <= 128
    ? await passwordHash(newPassword) : null;
  const changed = await db().begin(async tx => {
    const [previous] = await tx`
      SELECT role FROM private.platform_users WHERE username = ${username} AND role <> 'MASTER' FOR UPDATE
    `;
    if (previous?.role === 'BRONZE' && role === 'ADMIN' && !nextHash) return 'password-required';
    const [user] = await tx`
      UPDATE private.platform_users SET active = ${active}, role = ${role}, password_hash = COALESCE(${nextHash}, password_hash)
      WHERE username = ${username} AND role <> 'MASTER' RETURNING id
    `;
    if (!user) return false;
    await tx`DELETE FROM private.platform_sessions WHERE user_id = ${user.id}`;
    return true;
  });
  if (changed === 'password-required') return error('관리자로 변경하려면 새 비밀번호를 12자 이상 입력해 주세요.', 400);
  return changed ? NextResponse.json({ok: true}) : error('직원 계정을 찾을 수 없습니다.', 404);
}
