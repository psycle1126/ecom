import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';

export const dynamic='force-dynamic';
const employees=['마크(마케팅)','써니(영업)','레이첼(디자인)','샤론(CS/발주)'] as const;
type Employee=typeof employees[number];
const number=(value:unknown)=>Number(value||0).toLocaleString('ko-KR');
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

async function perform(role:Employee,message:string){
  const sql=db();
  const date=today();
  const month=`${date.slice(0,7)}-01`;
  if(role==='써니(영업)'){
    const rows=await sql`SELECT COALESCE(SUM(supply_amount) FILTER (WHERE sale_date=${date}),0) AS today,
      COALESCE(SUM(supply_amount) FILTER (WHERE sale_date>=${month}),0) AS month,
      COALESCE(SUM(profit) FILTER (WHERE sale_date>=${month}),0) AS profit,
      COUNT(*) FILTER (WHERE sale_date>=${month} AND unit_cost IS NULL)::int AS unknown
      FROM actual_sales WHERE sale_date>=${month}`;
    const r=rows[0];
    return `ERP 판매자료 점검 완료: 오늘 공급가액 ${number(r.today)}원, 이번 달 ${number(r.month)}원, 원가가 확인된 행의 이익금 ${number(r.profit)}원입니다. 이번 달 원가 미확인 ${number(r.unknown)}건은 이익 계산에서 제외했습니다. 요청 “${message}”에 필요한 추가 분석은 상품코드·기간을 지정해 주세요.`;
  }
  if(role==='마크(마케팅)'){
    const rows=await sql`SELECT product_name,SUM(quantity) AS quantity,SUM(supply_amount) AS supply
      FROM actual_sales WHERE sale_date>=${month} AND COALESCE(product_name,'') !~* '(모니터링[[:space:]]*트랩|먹이[[:space:]]*캡|물류비)'
      GROUP BY product_name ORDER BY quantity DESC LIMIT 3`;
    const top=rows.map((r,i)=>`${i+1}위 ${r.product_name} ${number(r.quantity)}개`).join(' · ');
    return `이번 달 판매량 상위 상품 점검 완료: ${top||'판매자료 없음'}. “${message}”의 기획안은 이 상품의 고객 용도·검색어·혜택 문구부터 검토해 주세요. 실시간 광고 순위는 검색 채널 연결 전이므로 확인된 순위로 제시하지 않습니다.`;
  }
  if(role==='레이첼(디자인)'){
    const rows=await sql`SELECT COUNT(*)::int AS total,COUNT(*) FILTER (WHERE NULLIF(TRIM(image_url),'') IS NULL)::int AS missing FROM products WHERE COALESCE(active,1)<>0`;
    const samples=await sql`SELECT name,sku FROM products WHERE COALESCE(active,1)<>0 AND NULLIF(TRIM(image_url),'') IS NULL ORDER BY id DESC LIMIT 3`;
    return `상품 이미지 점검 완료: 운영상품 ${number(rows[0].total)}개 중 대표 이미지 미등록 ${number(rows[0].missing)}개입니다.${samples.length?' 우선 점검: '+samples.map(r=>`${r.name}(${r.sku})`).join(' · ')+'.':''} “${message}”의 상세 시안 제작에는 원본 이미지와 수정 대상 상품코드가 필요합니다.`;
  }
  const orders=await sql`SELECT COUNT(*)::int AS total,COUNT(*) FILTER (WHERE order_status NOT IN ('DELIVERED','CANCELLED'))::int AS open FROM orders WHERE order_date>=${month}`;
  const unmapped=await sql`SELECT COUNT(*)::int AS count FROM channel_products WHERE product_id IS NULL`;
  return `주문·상품 연결 점검 완료: 이번 달 저장된 주문 ${number(orders[0].total)}건, 미완료 상태 ${number(orders[0].open)}건, 자체상품 미매핑 쇼핑몰 상품 ${number(unmapped[0].count)}개입니다. “${message}”에 대한 고객 답변 전송·발주 확정은 공식 채널 연결과 상담원 확인이 필요합니다.`;
}

export async function POST(request:NextRequest){
  const origin=request.headers.get('origin');
  if(origin&&origin!==request.nextUrl.origin)return NextResponse.json({error:'허용되지 않은 요청입니다.'},{status:403});
  let message='',requestedRole='';
  try{const body=await request.json();message=String(body.message||'').trim().slice(0,500);requestedRole=String(body.role||'')}catch{return NextResponse.json({error:'메시지를 읽을 수 없습니다.'},{status:400})}
  if(!message)return NextResponse.json({error:'업무 내용을 입력해 주세요.'},{status:400});
  if(requestedRole&&!employees.includes(requestedRole as Employee))return NextResponse.json({error:'담당 직원을 선택해 주세요.'},{status:400});
  const role:Employee=requestedRole as Employee||(/매출|판매량|영업|공급가액/.test(message)?employees[1]:/이미지|상세|디자인/.test(message)?employees[2]:/상품|재고|주문|문의|발주|CS/.test(message)?employees[3]:employees[0]);
  try{
    const sql=db();
    await sql`INSERT INTO agent_activity(role,status,message) VALUES (${role},'지시',${message})`;
    const reply=await perform(role,message);
    await sql`INSERT INTO agent_activity(role,status,message) VALUES (${role},'자료 점검',${reply})`;
    return NextResponse.json({role,reply,completed:false,executed:'read_only_check'},{headers:{'Cache-Control':'private, no-store'}});
  }catch(error){console.error('agent task failed',error);return NextResponse.json({error:'업무 자료 조회에 실패했습니다. 작업이 완료로 기록되지 않았습니다.'},{status:500})}
}
