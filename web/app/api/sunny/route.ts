import {NextRequest} from 'next/server';
import {getPlatformUser, sessionCookie} from '../../../lib/platform-auth';
import {db} from '../../../lib/db';
import {sunnyJson, sunnyOwner} from '../../../lib/sunny-auth';

export const dynamic = 'force-dynamic';
type Message = {role: 'user' | 'assistant'; content: string};

export async function POST(request: NextRequest) {
  const user = await getPlatformUser(request.cookies.get(sessionCookie)?.value);
  if (user?.role !== 'MASTER') return sunnyJson({error:'접근 권한이 없습니다.'}, 403);

  const body = await request.json().catch(() => null);
  const history: Message[] = Array.isArray(body?.messages)
    ? body.messages.slice(-8).flatMap((message: unknown) => {
      if (!message || typeof message !== 'object' || !('role' in message) || !('content' in message)) return [];
      if ((message.role !== 'user' && message.role !== 'assistant') || typeof message.content !== 'string') return [];
      return [{role:message.role,content:message.content.slice(0,1800)}];
    })
    : [];
  const question = history.at(-1)?.role === 'user' ? history.at(-1)?.content.trim() : '';
  if (!question) return sunnyJson({error:'질문을 입력해 주세요.'}, 400);
  const headlines: string[] = Array.isArray(body?.headlines)
    ? body.headlines.filter((item: unknown): item is string => typeof item === 'string').slice(0,12).map((item:string) => item.slice(0,220))
    : [];

  if (!process.env.SUNNY_OWNER_USERNAME || user.username !== process.env.SUNNY_OWNER_USERNAME) {
    const topic = /환율|증시|달러/.test(question) ? '환율·증시' : /트렌드|검색어/.test(question) ? '검색 트렌드' : /뉴스|이슈|소식|브리핑/.test(question) ? '뉴스' : '';
    if (!topic) return sunnyJson({error:'이 계정에는 Codex CLI 대화가 연결되어 있지 않습니다.'}, 503);
    const items = headlines.filter(item => item.startsWith(topic+' · ')).slice(0,4);
    return sunnyJson({reply: items.length
      ? '지금 수집된 '+topic+'입니다. 원문은 브리핑에서 열어볼 수 있어요.\n'+items.map((item,i) => (i+1)+'. '+item.slice(topic.length+3)).join('\n')
      : '현재 이 항목에 수집된 소식이 없습니다.'});
  }

  const sql = db();
  try {
    await sql`
      UPDATE private.sunny_chat_requests SET status = 'failed', messages = '[]', headlines = '[]'
      WHERE user_id = ${user.id} AND (
        (status = 'queued' AND created_at < now() - interval '20 seconds')
        OR (status = 'running' AND started_at < now() - interval '110 seconds')
      )
    `;
    const [job] = await sql`
      INSERT INTO private.sunny_chat_requests (user_id, messages, headlines)
      VALUES (${user.id}, ${sql.json(history)}, ${sql.json(headlines)})
      ON CONFLICT (user_id) WHERE status IN ('queued','running') DO NOTHING
      RETURNING id::text
    `;
    if (!job) return sunnyJson({error:'앞선 질문을 처리하고 있습니다. 잠시 후 다시 시도해 주세요.'}, 409);
    return sunnyJson({id:job.id}, 202);
  } catch {
    return sunnyJson({error:'Codex CLI 접수에 실패했습니다. 잠시 후 다시 시도해 주세요.'}, 503);
  }
}

export async function GET(request: NextRequest) {
  const user = await sunnyOwner(request);
  if (!user) return sunnyJson({error:'접근 권한이 없습니다.'}, 403);
  const id = request.nextUrl.searchParams.get('id') ?? '';
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return sunnyJson({error:'잘못된 요청입니다.'}, 400);
  const [job] = await db()`
    SELECT status, reply, EXTRACT(EPOCH FROM (now() - created_at))::int AS age
    FROM private.sunny_chat_requests WHERE id = ${id} AND user_id = ${user.id}
  `;
  if (!job) return sunnyJson({error:'대화 요청을 찾을 수 없습니다.'}, 404);
  if (job.status === 'queued' && job.age > 18) {
    const result = await db()`
      UPDATE private.sunny_chat_requests SET status = 'failed', messages = '[]', headlines = '[]'
      WHERE id = ${id} AND user_id = ${user.id} AND status = 'queued' RETURNING id
    `;
    if (result.length) return sunnyJson({error:'연동 PC의 Codex 실행기가 응답하지 않습니다.'}, 503);
  }
  if (job.status === 'failed') return sunnyJson({error:'Codex CLI가 답변을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.'}, 503);
  return sunnyJson({status:job.status, reply:job.reply});
}
