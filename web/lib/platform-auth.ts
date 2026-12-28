import {createHash, randomBytes, scrypt, timingSafeEqual} from 'node:crypto';
import {db} from './db';

export const sessionCookie = 'pharmcle_platform_session';
export const sessionSeconds = 8 * 60 * 60;
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const usernamePattern = /^[a-z0-9][a-z0-9._-]{2,63}$/;
export const roles = ['MASTER', 'ADMIN', 'BRONZE'] as const;
export type Role = typeof roles[number];
export const minPasswordLength = (role: Role) => role === 'BRONZE' ? 8 : 12;

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, {N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024}, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  return ['scrypt-v1', salt, (await derive(password, salt)).toString('hex')].join(':');
}

export async function verifyPassword(password: string, hash: string) {
  const match = /^scrypt-v1:([0-9a-f]{32}):([0-9a-f]{128})$/.exec(hash);
  const actual = await derive(password, match?.[1] ?? '00000000000000000000000000000000');
  return match !== null && timingSafeEqual(actual, Buffer.from(match[2], 'hex'));
}

export async function getPlatformUser(token?: string) {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const [user] = await db()`
    SELECT u.id::text, u.username, u.name, u.role, u.email
    FROM private.platform_sessions s JOIN private.platform_users u ON s.user_id = u.id
    WHERE s.token_hash = ${digest(token)} AND s.expires_at > now() AND u.active
      AND u.role IN ('MASTER','ADMIN','BRONZE')
  `;
  return user ? {id: String(user.id), username: String(user.username), name: String(user.name), email: String(user.email), role: user.role as Role} : null;
}

