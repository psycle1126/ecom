import {NextRequest} from 'next/server';
import {db} from '../../../../lib/db';
import {sunnyJson} from '../../../../lib/sunny-auth';
import {cloudPushConfig, matchesCloudToken, runCloudPush} from '../../../../lib/sunny-cloud-push.mjs';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  const header = request.headers.get('authorization');
  if (!header || !/^Bearer [a-f0-9]{64}$/.test(header)) return sunnyJson({error:'접근 권한이 없습니다.'}, 401);
  try {
    const sql = db();
    const config = await cloudPushConfig(sql);
    if (!config || !matchesCloudToken(header, config.token)) return sunnyJson({error:'접근 권한이 없습니다.'}, 401);
    return sunnyJson(await runCloudPush(sql, config));
  } catch {
    console.error('Sunny cloud dispatch failed');
    return sunnyJson({error:'써니 클라우드 알림을 처리하지 못했습니다.'}, 503);
  }
}
