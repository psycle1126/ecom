import {after, NextRequest} from 'next/server';
import {setTimeout as delay} from 'node:timers/promises';
import {sunnyJson, sunnyOwner} from '../../../../lib/sunny-auth';
import {db} from '../../../../lib/db';
import {cloudPushConfig, pushSunnyDevice} from '../../../../lib/sunny-cloud-push.mjs';

export const maxDuration = 40;

const trustedHosts = new Set([
  'fcm.googleapis.com', 'web.push.apple.com', 'updates.push.services.mozilla.com',
  'android.googleapis.com',
]);

function pushEndpoint(value: unknown) {
  if (typeof value !== 'string' || value.length > 1500) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.hash &&
      (trustedHosts.has(url.hostname) || /^[a-z0-9-]+\.notify\.windows\.com$/.test(url.hostname)) ? url.href : null;
  } catch { return null; }
}

export async function GET(request: NextRequest) {
  const owner = await sunnyOwner(request);
  if (!owner) return sunnyJson({error:'개인 비서 소유자만 알림을 설정할 수 있습니다.'}, 403);
  return sunnyJson({publicKey:process.env.SUNNY_VAPID_PUBLIC_KEY || null});
}

export async function POST(request: NextRequest) {
  const owner = await sunnyOwner(request);
  if (!owner) return sunnyJson({error:'접근 권한이 없습니다.'}, 403);
  if (!process.env.SUNNY_VAPID_PUBLIC_KEY) return sunnyJson({error:'알림 서버를 연결하는 중입니다.'}, 503);
  const data = await request.json().catch(() => null);
  const endpoint = pushEndpoint(data?.endpoint);
  if (!endpoint) return sunnyJson({error:'이 기기의 알림 주소를 확인할 수 없습니다.'}, 400);
  const sql = db();
  if (data.action === 'unsubscribe') {
    await sql`DELETE FROM private.sunny_push_devices WHERE endpoint = ${endpoint} AND user_id = ${owner.id}`;
    return sunnyJson({ok:true});
  }
  if (data.action === 'test') {
    const config = await cloudPushConfig(sql).catch(() => null);
    if (config && config.owner === owner.username) {
      const [device] = await sql`
        SELECT endpoint, subscription, user_id FROM private.sunny_push_devices
        WHERE endpoint=${endpoint} AND user_id=${owner.id}
      `;
      if (!device) return sunnyJson({error:'이 기기에서 알림을 먼저 켜 주세요.'}, 404);
      after(async () => {
        await delay(15000);
        const [current] = await sql`
          SELECT d.endpoint, d.subscription, d.user_id
          FROM private.sunny_push_devices d JOIN private.platform_users u ON u.id=d.user_id
          WHERE d.endpoint=${device.endpoint} AND d.user_id=${owner.id} AND u.active AND u.role='MASTER'
        `;
        if (current) {
          const result = await pushSunnyDevice(sql, current, config.vapidDetails);
          console.info('Sunny cloud test notification', {result});
        }
      });
      return sunnyJson({ok:true,delaySeconds:15}, 202);
    }
    const result = await sql`
      UPDATE private.sunny_push_devices SET test_requested = true
      WHERE endpoint = ${endpoint} AND user_id = ${owner.id} RETURNING endpoint
    `;
    return result.length ? sunnyJson({ok:true}) : sunnyJson({error:'이 기기에서 알림을 먼저 켜 주세요.'}, 404);
  }
  const {auth, p256dh} = data.keys || {};
  if (typeof auth !== 'string' || typeof p256dh !== 'string' ||
      !/^[\w-]{22}$/.test(auth) || !/^[\w-]{87}$/.test(p256dh)) {
    return sunnyJson({error:'이 기기의 알림 정보를 확인할 수 없습니다.'}, 400);
  }
  await sql`
    INSERT INTO private.sunny_push_devices (endpoint, user_id, subscription)
    VALUES (${endpoint}, ${owner.id}, ${sql.json({endpoint,keys:{auth,p256dh}})})
    ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, subscription = EXCLUDED.subscription,
    seen_ids = CASE WHEN sunny_push_devices.user_id = EXCLUDED.user_id THEN sunny_push_devices.seen_ids ELSE NULL END
  `;
  return sunnyJson({ok:true});
}
