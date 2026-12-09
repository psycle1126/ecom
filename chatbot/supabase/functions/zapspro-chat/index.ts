import { createClient } from 'npm:@supabase/supabase-js@2';
import { widget } from './widget.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const allowed = new Set(['https://www.zapspro.co.kr', 'https://zapspro.co.kr', 'https://farmcl-ecommerce-manager.vercel.app', 'https://t5v4qebynuokcr9tzdqzrm.streamlit.app', 'http://localhost:8501', 'http://127.0.0.1:8501']);
const json = (data: unknown, status = 200, origin = '') => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': allowed.has(origin) ? origin : '', 'access-control-allow-headers': 'content-type,authorization', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'vary': 'Origin' } });
const hash = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(x => x.toString(16).padStart(2, '0')).join('');
const clean = (s: unknown) => String(s ?? '').trim().slice(0, 2000);
const idleMs = 10 * 60 * 1000;
const adminEmails = new Set((Deno.env.get('ZAPSPRO_ADMIN_EMAILS') ?? Deno.env.get('ZAPSPRO_ADMIN_EMAIL') ?? '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean));
const rootAdminEmail = [...adminEmails][0] ?? '';
const expired = (updatedAt: string) => Date.now() - new Date(updatedAt).getTime() >= idleMs;
const closeIdle = async (thread: { id: string; status: string; updated_at: string }) => {
  if (thread.status === 'closed') return true;
  if (!expired(thread.updated_at)) return false;
  const { error } = await db.from('zaps_chat_threads').update({ status: 'closed' }).eq('id', thread.id).neq('status', 'closed');
  if (error) throw error;
  return true;
};

const simpleReply = (message: string) => {
  const q = message.trim().toLowerCase();
  if (/(안[돼되]|오류|불가|못|변경|취소|반품|교환|환불|재고|재입고|대량|주문번호|배송지|송장|가격|결제|금액|언제|확인해|확인해줘)/.test(q)) return '';
  const answers: [RegExp, string][] = [
    [/msds|물질안전보건자료/i, '제품별 MSDS는 잡스프로몰 자료실에서 확인하실 수 있습니다. https://www.zapspro.co.kr/board/list.php?bdId=msds'],
    [/가입.*(방법|신청)|신규가입/i, '사업자 신규 가입은 잡스프로몰 가입 화면에서 신청하실 수 있습니다. https://www.zapspro.co.kr/member/join_agreement.php'],
    [/가입.*(서류|자료)/i, '사업자 가입 필수 자료는 잡스프로몰 공지에서 확인하실 수 있습니다. https://www.zapspro.co.kr/board/view.php?page=&bdId=notice&sno=212'],
    [/주문.*(내역|조회)/i, '로그인 후 마이페이지에서 주문내역을 확인하실 수 있습니다. https://www.zapspro.co.kr/mypage/index.php'],
    [/견적서.*(방법|요청)/i, '견적서 요청 방법은 잡스프로몰 안내에서 확인하실 수 있습니다. https://www.zapspro.co.kr/board/view.php?page=&bdId=notice&sno=214'],
    [/계산서.*(방법|발급)/i, '계산서 발급 방법은 잡스프로몰 안내에서 확인하실 수 있습니다. https://www.zapspro.co.kr/board/view.php?page=&bdId=notice&sno=213']
  ];
  return answers.find(([pattern]) => pattern.test(q))?.[1] ?? '';
};
const sharonReply = async (threadId: string, topic: string, message: string) => {
  const simple = simpleReply(message);
  const answer = simple
    ? '샤론 자동안내: ' + simple + ' 추가 확인이 필요하면 이 대화에 말씀해 주세요.'
    : '샤론 자동접수: 문의를 확인했습니다. 개별 주문·재고·가격·교환 관련 내용은 담당자가 확인한 뒤 이 대화에서 답변드리겠습니다.';
  const inserted = await db.from('zaps_chat_messages').insert({ thread_id: threadId, sender: 'staff', body: answer });
  if (inserted.error) throw inserted.error;
  const updated = await db.from('zaps_chat_threads').update({ status: simple ? 'answered' : 'waiting', updated_at: new Date().toISOString() }).eq('id', threadId);
  if (updated.error) throw updated.error;
  const record = await db.from('agent_activity').insert({
    role: '샤론(CS)',
    status: simple ? '자동 안내 완료' : '상담원 확인 필요',
    message: (simple ? '기본 문의 자동 안내 · ' : '고객 문의 접수 · ') + topic.slice(0, 70),
    needs: simple ? '자동 안내를 전송했습니다.' : '문의 내용을 확인하고 고객에게 답변해 주세요. 상담 ID: ' + threadId
  });
  if (record.error) console.error('Rachel activity log failed', record.error);
};

Deno.serve(async req => {
  const url = new URL(req.url), origin = req.headers.get('origin') ?? '';
  if (url.searchParams.has('widget')) return new Response(widget, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } });
  if (req.method === 'OPTIONS') return json({}, 200, origin);
  try {
    const action = url.searchParams.get('action') ?? '';
    const staff = action.startsWith('staff_');
    if (staff) {
      const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
      if (!token) return json({ error: 'unauthorized' }, 401, origin);
      const { data: authData, error: authError } = await db.auth.getUser(token);
      const authUser = authData.user;
      if (authError || (!adminEmails.has(authUser?.email?.toLowerCase() ?? '') && authUser?.app_metadata?.doctorjobs_admin !== true)) return json({ error: 'unauthorized' }, 401, origin);
    } else if (!allowed.has(origin)) return json({ error: 'origin rejected' }, 403, origin);
    if (action === 'products' && req.method === 'GET') {
      const query = clean(url.searchParams.get('q')).slice(0, 100);
      if (query.length < 2) return json({ products: [] }, 200, origin);
      const escaped = query.replace(/[%,_\\]/g, '');
      const { data, error } = await db.from('channel_products')
        .select('channel_product_id,channel_product_name,image_url')
        .eq('channel', 'GODOMALL').eq('active', 1)
        .or('in_current_catalog.eq.1,in_current_catalog.is.null')
        .ilike('channel_product_name', `%${escaped}%`)
        .order('channel_product_name').limit(20);
      if (error) throw error;
      return json({ products: (data ?? []).map(row => ({
        goods_no: row.channel_product_id,
        name: row.channel_product_name,
        image_url: row.image_url
      })) }, 200, origin);
    }
    if (action === 'start' && req.method === 'POST') {
      const body = await req.json(), message = clean(body.message), topic = clean(body.topic).slice(0, 80);
      if (!message || message.length > 2000) return json({ error: 'message required' }, 400, origin);
      const token = crypto.randomUUID() + crypto.randomUUID();
      const { data: thread, error } = await db.from('zaps_chat_threads').insert({ customer_token_hash: await hash(token), topic: '비회원 · ' + topic }).select('id').single();
      if (error) throw error;
      const result = await db.from('zaps_chat_messages').insert({ thread_id: thread.id, sender: 'customer', body: message });
      if (result.error) throw result.error;
      await sharonReply(thread.id, topic, message);
      return json({ id: thread.id, token }, 200, origin);
    }
    if (action === 'messages' && req.method === 'POST') {
      const body = await req.json();
      const { data: thread } = await db.from('zaps_chat_threads').select('id,status,updated_at').eq('id', String(body.id ?? '')).eq('customer_token_hash', await hash(String(body.token ?? ''))).maybeSingle();
      if (!thread) return json({ error: 'not found' }, 404, origin);
      if (await closeIdle(thread)) return json({ status: 'closed', messages: [] }, 200, origin);
      const { data, error } = await db.from('zaps_chat_messages').select('id,sender,body,created_at').eq('thread_id', thread.id).order('id');
      if (error) throw error;
      return json({ status: thread.status, last_activity_at: thread.updated_at, messages: data }, 200, origin);
    }
    if (action === 'send' && req.method === 'POST') {
      const body = await req.json(), message = clean(body.message);
      if (!message || message.length > 2000) return json({ error: 'invalid message' }, 400, origin);
      const { data: thread } = await db.from('zaps_chat_threads').select('id,status,updated_at').eq('id', String(body.id ?? '')).eq('customer_token_hash', await hash(String(body.token ?? ''))).maybeSingle();
      if (!thread) return json({ error: 'not found' }, 404, origin);
      if (await closeIdle(thread)) return json({ error: 'conversation closed' }, 409, origin);
      const { error } = await db.from('zaps_chat_messages').insert({ thread_id: thread.id, sender: 'customer', body: message });
      if (error) throw error;
      await sharonReply(thread.id, '', message);
      return json({ ok: true }, 200, origin);
    }
    if (action === 'close' && req.method === 'POST') {
      const body = await req.json();
      const { data: thread } = await db.from('zaps_chat_threads').select('id').eq('id', String(body.id ?? '')).eq('customer_token_hash', await hash(String(body.token ?? ''))).maybeSingle();
      if (!thread) return json({ error: 'not found' }, 404, origin);
      const { error } = await db.from('zaps_chat_threads').update({ status: 'closed', updated_at: new Date().toISOString() }).eq('id', thread.id);
      if (error) throw error;
      return json({ ok: true }, 200, origin);
    }
    if (action === 'staff_activity' && req.method === 'GET') {
      const { data, error } = await db.from('agent_activity')
        .select('checked_at,role,status,message,needs')
        .order('checked_at', { ascending: false }).limit(15);
      if (error) throw error;
      return json({ activities: data ?? [] }, 200, origin);
    }
    if (action === 'staff_admin_list' && req.method === 'GET') {
      const { data: authData } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, ''));
      const currentUser = authData.user!;
      const isRoot = currentUser.email?.toLowerCase() === rootAdminEmail;
      const users = isRoot ? await db.auth.admin.listUsers({ page: 1, perPage: 1000 }) : { data: { users: [currentUser] }, error: null };
      if (users.error) throw users.error;
      const admins = users.data.users.filter(u => adminEmails.has(u.email?.toLowerCase() ?? '') || u.app_metadata?.doctorjobs_admin === true).map(u => ({
        id: u.id,
        email: u.email,
        root: u.email?.toLowerCase() === rootAdminEmail,
        profile: u.app_metadata?.doctorjobs_profile ?? {}
      }));
      return json({ admins, current_id: currentUser.id, can_add: isRoot }, 200, origin);
    }
    if (action === 'staff_admin_save' && req.method === 'POST') {
      const body = await req.json();
      const { data: authData } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, ''));
      const currentUser = authData.user!;
      const profile = {
        name: clean(body.name).slice(0, 80),
        team: clean(body.team).slice(0, 80),
        phone: clean(body.phone).slice(0, 40),
        contactEmail: clean(body.contactEmail).slice(0, 160),
        responsibilities: clean(body.responsibilities).slice(0, 1000)
      };
      const appMetadata = { ...currentUser.app_metadata, doctorjobs_admin: true, doctorjobs_profile: profile };
      const update: any = { app_metadata: appMetadata };
      if (typeof body.newPassword === 'string' && body.newPassword.length) {
        if (body.newPassword.length < 8) return json({ error: '비밀번호는 8자 이상이어야 합니다.' }, 400, origin);
        update.password = body.newPassword;
      }
      const { error } = await db.auth.admin.updateUserById(currentUser.id, update);
      if (error) throw error;
      return json({ ok: true }, 200, origin);
    }
    if (action === 'staff_admin_invite' && req.method === 'POST') {
      const { data: authData } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, ''));
      if (authData.user?.email?.toLowerCase() !== rootAdminEmail) return json({ error: '최고 관리자만 새 관리자를 추가할 수 있습니다.' }, 403, origin);
      const body = await req.json();
      const email = clean(body.email).toLowerCase().slice(0, 160);
      const name = clean(body.name).slice(0, 80);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) return json({ error: '이름과 올바른 이메일을 입력해 주세요.' }, 400, origin);
      const profile = {
        name, team: clean(body.team).slice(0, 80), phone: clean(body.phone).slice(0, 40),
        contactEmail: clean(body.contactEmail || email).slice(0, 160), responsibilities: clean(body.responsibilities).slice(0, 1000)
      };
      const invited = await db.auth.admin.inviteUserByEmail(email, { data: { name } });
      if (invited.error) throw invited.error;
      const { error } = await db.auth.admin.updateUserById(invited.data.user.id, { app_metadata: { ...invited.data.user.app_metadata, doctorjobs_admin: true, doctorjobs_profile: profile } });
      if (error) throw error;
      return json({ ok: true, email }, 200, origin);
    }
    if (action === 'staff_task' && req.method === 'POST') {
      const body = await req.json();
      const assignee = clean(body.assignee).slice(0, 30), role = clean(body.role).slice(0, 60), instructions = clean(body.instructions).slice(0, 1500);
      const aliases: Record<string, string> = { 'mark': 'MARK', '마크': 'MARK', 'sharon': 'Sharon', '샤론': 'Sharon', 'rachel': 'Rachel', 'anne': 'Rachel', '앤': 'Rachel', '안느': 'Rachel' };
      const canonical = aliases[assignee.toLowerCase()];
      if (!canonical || !instructions) return json({ error: '직원 이름과 업무 지시 내용을 확인해 주세요.' }, 400, origin);
      const integratedRole = canonical === 'Rachel' ? '브랜드 · B2B 디자인' : role;
      const dueDate = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const task = await db.from('work_items').insert({ title: canonical + ' 업무 지시', notes: '담당: ' + canonical + ' · ' + integratedRole + '\n' + instructions, due_date: dueDate });
      if (task.error) throw task.error;
      const activity = await db.from('agent_activity').insert({ role: canonical + '(' + integratedRole + ')', status: '업무 지시 등록', message: instructions.slice(0, 180), needs: instructions });
      if (activity.error) throw activity.error;
      return json({ ok: true, assignee: canonical, status: '업무 지시가 접수되었습니다.', report: '업무 요청을 공유 업무 목록과 직원 활동 내역에 등록했습니다. 실행 결과는 자료 접근이 가능한 업무부터 확인해 보고합니다.' }, 200, origin);
    }
    if (action === 'staff_dashboard' && req.method === 'GET') {
      const kind = url.searchParams.get('kind') ?? '';
      if (kind === 'catalog') {
        const period = url.searchParams.get('period') ?? 'month';
        const query = clean(url.searchParams.get('q')).toLocaleLowerCase('ko-KR');
        const kstToday = new Date(Date.now() + 9 * 60 * 60 * 1000);
        const year = kstToday.getUTCFullYear(), month = kstToday.getUTCMonth(), day = kstToday.getUTCDate();
        const endDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const weekdayFromMonday = (kstToday.getUTCDay() + 6) % 7;
        const monday = new Date(Date.UTC(year, month, day - weekdayFromMonday));
        const weekStart = `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, '0')}-${String(monday.getUTCDate()).padStart(2, '0')}`;
        const startDate = period === 'today' ? endDate
          : period === 'week' ? weekStart
            : period === 'year' ? `${year}-01-01`
              : `${year}-${String(month + 1).padStart(2, '0')}-01`;
        const { data, error } = await db.from('channel_products')
          .select('product_id,channel_product_id,channel_product_name,seller_management_code,sale_price,discounted_price,stock_quantity,status_type,display_status,last_synced_at,image_url,in_current_catalog')
          .eq('channel', 'GODOMALL').eq('active', 1)
          .or('in_current_catalog.eq.1,in_current_catalog.is.null')
          .order('channel_product_name').limit(1000);
        if (error) throw error;
        const products = (data ?? []).filter(p => !query || [p.channel_product_name, p.seller_management_code, p.channel_product_id].some(value => String(value ?? '').toLocaleLowerCase('ko-KR').includes(query)));
        const { data: sales, error: salesError } = await db.from('actual_sales').select('item_code,quantity,supply_amount,profit')
          .eq('distribution', '온라인PCO(잡스프로)').gte('sale_date', startDate).lte('sale_date', endDate).limit(5000);
        if (salesError) throw salesError;
        const stats = new Map<string, { sold_quantity: number; sales_amount: number; profit_amount: number }>();
        for (const row of sales ?? []) {
          const key = String(row.item_code ?? ''); if (!key) continue;
          const old = stats.get(key) ?? { sold_quantity: 0, sales_amount: 0, profit_amount: 0 };
          old.sold_quantity += Number(row.quantity ?? 0); old.sales_amount += Number(row.supply_amount ?? 0); old.profit_amount += Number(row.profit ?? 0); stats.set(key, old);
        }
        const productStats = (p: (typeof products)[number]) => stats.get(String(p.seller_management_code ?? '')) ?? stats.get(String(p.channel_product_id ?? '')) ?? { sold_quantity: 0, sales_amount: 0, profit_amount: 0 };
        const maxSales = Math.max(1, ...products.map(p => productStats(p).sold_quantity));
        const ranked = products.map(p => ({ ...p, ...productStats(p), max_sales_quantity: maxSales }))
          .sort((a, b) => b.sold_quantity - a.sold_quantity || String(a.channel_product_name ?? '').localeCompare(String(b.channel_product_name ?? ''), 'ko'));
        return json({ products: ranked, total: products.length, synced_at: products.map(p => p.last_synced_at).filter(Boolean).sort().at(-1) ?? null, popularity_source: '유통 · 온라인PCO(잡스프로) ERP 원장' }, 200, origin);
      }
      if (kind === 'sales' || kind === 'summary') {
        const dateKey = (date: Date) => new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const today = new Date();
        const localToday = new Date(today.getTime() + 9 * 60 * 60 * 1000);
        const y = localToday.getUTCFullYear(), m = localToday.getUTCMonth(), d = localToday.getUTCDate();
        const todayDate = new Date(Date.UTC(y, m, d));
        const periods: Record<string, [Date, Date]> = {
          today: [todayDate, todayDate],
          yesterday: [new Date(todayDate.getTime() - 86400000), new Date(todayDate.getTime() - 86400000)],
          '7d': [new Date(todayDate.getTime() - 6 * 86400000), todayDate],
          month: [new Date(Date.UTC(y, m, 1)), todayDate],
          prevmonth: [new Date(Date.UTC(y, m - 1, 1)), new Date(Date.UTC(y, m, 0))],
          year: [new Date(Date.UTC(y, 0, 1)), todayDate],
          history: [new Date(Date.UTC(2025, 0, 1)), todayDate]
        };
        const period = url.searchParams.get('period') ?? 'today';
        const [fromDate, toDate] = periods[period] ?? periods.today;
        const from = dateKey(fromDate), to = dateKey(toDate);
        const q = clean(url.searchParams.get('q')).toLowerCase();
        const { data: source, error, count } = await db.from('actual_sales')
          .select('sale_date,channel,customer,product_id,quantity,supply_amount,total,product_name,profit,item_code,unit_cost', { count: 'exact' })
          .eq('distribution', '온라인PCO(잡스프로)')
          .gte('sale_date', from).lte('sale_date', to)
          .order('sale_date', { ascending: false }).limit(5000);
        if (error) throw error;
        const rows = source ?? [];
        let latestAvailableDate: string | null = rows[0]?.sale_date ?? null;
        if (!latestAvailableDate) {
          const { data: latest, error: latestError } = await db.from('actual_sales').select('sale_date')
            .eq('distribution', '온라인PCO(잡스프로)').lt('sale_date', from)
            .order('sale_date', { ascending: false }).limit(1);
          if (latestError) throw latestError;
          latestAvailableDate = latest?.[0]?.sale_date ?? null;
        }
        const ids = [...new Set(rows.map(r => r.product_id).filter(Boolean))];
        const costs = new Map<number, { sku: string; name: string; cost: number; supply: number; sale: number }>();
        if (ids.length) {
          const { data: products, error: productError } = await db.from('products').select('id,sku,name,cost_price,supply_price,sale_price').in('id', ids);
          if (productError) throw productError;
          for (const p of products ?? []) costs.set(Number(p.id), { sku: p.sku ?? '', name: p.name ?? '', cost: Number(p.cost_price ?? 0), supply: Number(p.supply_price ?? 0), sale: Number(p.sale_price ?? 0) });
        }
        const mapped = rows.map(r => {
          const p = costs.get(Number(r.product_id));
          const quantity = Number(r.quantity ?? 0), total = Number(r.supply_amount ?? 0), profit = Number(r.profit ?? 0);
          const unitCost = Number(r.unit_cost ?? p?.cost ?? 0);
          const sale = quantity ? total / quantity : total;
          return { date: r.sale_date, channel: r.channel, customer: r.customer || r.channel || '', item_code: r.item_code || p?.sku || '', product_name: r.product_name || p?.name || '', quantity, consumer_price: p?.sale ?? 0, sale_price: sale, supply_price: Number(r.supply_amount ?? 0), cost: unitCost * quantity, profit, margin: total ? profit / total * 100 : null, sales: total };
        }).filter(r => !q || [r.customer, r.product_name, r.item_code].some(v => String(v ?? '').toLowerCase().includes(q)));
        if (kind === 'sales') return json({ rows: mapped, total_rows: mapped.length, source_rows: count ?? rows.length, latest_available_date: latestAvailableDate, source_complete: (count ?? rows.length) <= rows.length, source: 'actual_sales · 유통 - 온라인 PCO ERP 원장' }, 200, origin);
        const sum = async (start: Date, end: Date) => {
          const {data, error, count} = await db.from('actual_sales')
            .select('supply_amount,profit', {count:'exact'})
            .eq('distribution','온라인PCO(잡스프로)')
            .gte('sale_date',dateKey(start)).lte('sale_date',dateKey(end)).limit(5000);
          if(error) throw error;
          if((count ?? 0)>5000) throw new Error('comparison range exceeds verified row limit');
          return (data ?? []).reduce((acc,r)=>({sales:acc.sales+Number(r.supply_amount ?? 0),profit:acc.profit+Number(r.profit ?? 0)}),{sales:0,profit:0});
        };
        const comparison = url.searchParams.get('compare') ?? 'week';
        let currentRange: [Date, Date] = periods.month, previousRange: [Date, Date] = periods.prevmonth, label = '이번 달과 저번 달';
        if (comparison === 'day') { currentRange = periods.today; previousRange = periods.yesterday; label = '오늘과 어제'; }
        else if (comparison === 'week') { const weekday = (todayDate.getUTCDay() + 6) % 7; const monday = new Date(todayDate.getTime() - weekday * 86400000); currentRange = [monday, todayDate]; previousRange = [new Date(monday.getTime() - 7 * 86400000), new Date(monday.getTime() - 86400000)]; label = '이번 주와 저번 주'; }
        const [a,b] = await Promise.all([sum(...currentRange),sum(...previousRange)]), delta = a.sales - b.sales;
        const grouped = new Map<string, { product_name: string; quantity: number; sales: number; profit: number }>();
        for (const r of mapped) { const key = r.product_name || '상품명 미등록'; const old = grouped.get(key) ?? { product_name: key, quantity: 0, sales: 0, profit: 0 }; old.quantity += r.quantity; old.sales += r.sales; old.profit += r.profit; grouped.set(key, old); }
        return json({ orders: mapped, latest_available_date: latestAvailableDate, source: 'actual_sales · 유통 - 온라인 PCO ERP 원장', total_sales: mapped.reduce((n, r) => n + r.sales, 0), total_profit: mapped.reduce((n, r) => n + r.profit, 0), row_count: count ?? mapped.length, products: [...grouped.values()].sort((x, y) => y.sales - x.sales), comparison: { label, current: a.sales, previous: b.sales, delta, percent: b.sales ? delta / b.sales * 100 : null }, source_complete: (count ?? rows.length) <= rows.length }, 200, origin);
      }
      return json({ error: 'unsupported dashboard view' }, 400, origin);
    }
    if (action === 'staff_threads' && req.method === 'GET') {
      const cutoff = new Date(Date.now() - idleMs).toISOString();
      const expiry = await db.from('zaps_chat_threads').update({ status: 'closed' }).neq('status', 'closed').neq('status', 'test').lt('updated_at', cutoff);
      if (expiry.error) throw expiry.error;
      const { data, error } = await db.from('zaps_chat_threads').select('id,topic,status,created_at,updated_at').neq('status', 'test').order('updated_at', { ascending: false }).limit(100);
      if (error) throw error;
      return json({ threads: data }, 200, origin);
    }
    if (action === 'staff_messages' && req.method === 'GET') {
      const id = url.searchParams.get('id') ?? '';
      const { data, error } = await db.from('zaps_chat_messages').select('id,sender,body,created_at').eq('thread_id', id).order('id');
      if (error) throw error;
      return json({ messages: data }, 200, origin);
    }
    if (action === 'staff_send' && req.method === 'POST') {
      const body = await req.json(), message = clean(body.message), id = String(body.id ?? '');
      if (!message || message.length > 2000) return json({ error: 'invalid message' }, 400, origin);
      const { data: thread } = await db.from('zaps_chat_threads').select('id,status,updated_at').eq('id', id).maybeSingle();
      if (!thread) return json({ error: 'not found' }, 404, origin);
      if (await closeIdle(thread)) return json({ error: 'conversation closed' }, 409, origin);
      const { error } = await db.from('zaps_chat_messages').insert({ thread_id: id, sender: 'staff', body: message });
      if (error) throw error;
      await db.from('zaps_chat_threads').update({ status: 'answered', updated_at: new Date().toISOString() }).eq('id', id);
      return json({ ok: true }, 200, origin);
    }
    return json({ error: 'not found' }, 404, origin);
  } catch (error) { console.error(error); return json({ error: 'request failed' }, 500, origin); }
});
