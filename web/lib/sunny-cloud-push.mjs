import {createHash, timingSafeEqual} from 'node:crypto';
import {sendNotification} from 'web-push';

export async function cloudPushConfig(sql) {
  const publicKey = process.env.SUNNY_VAPID_PUBLIC_KEY;
  const owner = process.env.SUNNY_OWNER_USERNAME;
  if (!publicKey || !owner) return null;
  const rows = await sql`
    SELECT name, decrypted_secret FROM vault.decrypted_secrets
    WHERE name IN ('pharmcle_sunny_vapid_private', 'pharmcle_sunny_cron_token')
  `;
  const secrets = Object.fromEntries(rows.map(row => [row.name, row.decrypted_secret]));
  if (!secrets.pharmcle_sunny_vapid_private || !secrets.pharmcle_sunny_cron_token) return null;
  return {
    owner, token: secrets.pharmcle_sunny_cron_token,
    vapidDetails: {
      subject:'https://pharmcle-ecom-manager.vercel.app/',
      publicKey, privateKey:secrets.pharmcle_sunny_vapid_private,
    },
  };
}

export function matchesCloudToken(header, secret) {
  const token = header?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  return !!token && secret.length === 64 && timingSafeEqual(Buffer.from(token), Buffer.from(secret));
}

export async function pushSunnyDevice(sql, device, vapidDetails) {
  try {
    await sendNotification(device.subscription, null, {vapidDetails, TTL:3600, timeout:8000});
    return 'accepted';
  } catch (error) {
    if ([404,410].includes(error.statusCode)) {
      await sql`DELETE FROM private.sunny_push_devices WHERE endpoint = ${device.endpoint} AND user_id = ${device.user_id}`;
      return 'expired';
    }
    console.error('Sunny cloud push rejected', {status: error.statusCode || null});
    return 'failed';
  }
}

async function headlineIds() {
  const response = await fetch('https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko', {
    cache:'no-store', signal:AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error('Headline feed unavailable');
  const xml = await response.text();
  return [...xml.matchAll(/<guid\b[^>]*>([^<]+)<\/guid>/g)].slice(0,5)
    .map((item) => createHash('sha256').update(item[1].trim()).digest('hex'));
}

export async function runCloudPush(sql, config) {
  const devices = await sql`
    SELECT d.endpoint, d.subscription, d.user_id FROM private.sunny_push_devices d
    JOIN private.platform_users u ON u.id=d.user_id
    WHERE u.active AND u.role='MASTER' AND u.username=${config.owner}
      AND (d.checked_at IS NULL OR d.checked_at < now() - interval '29 minutes')
  `;
  const report = {checked:devices.length, accepted:0, expired:0, failed:0};
  if (!devices.length) return report;
  const ids = await headlineIds();
  if (!ids.length) throw new Error('No headline IDs found');
  await Promise.all(devices.map(async (device) => {
    const [claim] = await sql`
      UPDATE private.sunny_push_devices SET checked_at=now()
      WHERE endpoint=${device.endpoint} AND user_id=${device.user_id}
        AND (checked_at IS NULL OR checked_at < now() - interval '29 minutes')
      RETURNING checked_at, seen_ids
    `;
    if (!claim) return;
    const seen = claim.seen_ids || [];
    const fresh = claim.seen_ids && ids.some(id => !seen.includes(id));
    if (fresh) {
      const status = await pushSunnyDevice(sql, device, config.vapidDetails);
      report[status]++;
      if (status !== 'accepted') return;
    }
    const next = [...new Set([...ids,...seen])].slice(0,100);
    await sql`
      UPDATE private.sunny_push_devices SET seen_ids=ARRAY(SELECT jsonb_array_elements_text(${sql.json(next)}::jsonb))
      WHERE endpoint=${device.endpoint} AND user_id=${device.user_id}
    `;
  }));
  return report;
}
