import {NextResponse} from 'next/server';
import {db} from '../../../lib/db';

export const dynamic='force-dynamic';

export async function GET(){
  try{
    const month=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit'}).format(new Date())+'-01';
    const sql=db();
    const rows=await sql`SELECT
      (SELECT COUNT(*)::int FROM orders WHERE order_status NOT IN ('DELIVERED','CANCELLED')) AS open_orders,
      (SELECT COUNT(*)::int FROM channel_products WHERE product_id IS NULL) AS unmapped_products,
      (SELECT COUNT(*)::int FROM products WHERE COALESCE(active,1)<>0 AND NULLIF(TRIM(image_url),'') IS NULL) AS missing_images,
      (SELECT COUNT(*)::int FROM actual_sales WHERE sale_date>=${month} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)') AND unit_cost IS NULL) AS unknown_cost_rows`;
    const r=rows[0],checkedAt=new Date().toISOString();
    const checks=[
      {role:'샤론(CS/발주)',status:'연결 전',summary:'이 플랫폼 전용 CS 채널은 연결 전입니다. 기존 고객센터의 상담 건수는 이 화면에 표시하지 않습니다.'},
      {role:'써니(영업)',status:Number(r.unknown_cost_rows)>0?'확인 필요':'정상',summary:Number(r.unknown_cost_rows)>0?`이번 달 원가 미확인 판매 ${r.unknown_cost_rows}행. 품번 원가를 확인해 주세요.`:'이번 달 원가 미확인 판매행이 없습니다.'},
      {role:'레이첼(디자인)',status:Number(r.missing_images)>0?'확인 필요':'정상',summary:Number(r.missing_images)>0?`대표 이미지가 없는 운영상품 ${r.missing_images}개. 상품관리에서 확인해 주세요.`:'운영상품 대표 이미지 누락이 없습니다.'},
      {role:'마크(마케팅)',status:Number(r.unmapped_products)>0?'확인 필요':'정상',summary:Number(r.unmapped_products)>0?`자체상품 미매핑 쇼핑몰 상품 ${r.unmapped_products}개. 상품 수집·매핑을 확인해 주세요.`:'쇼핑몰 상품 미매핑 항목이 없습니다.'},
    ];
    return NextResponse.json({checks,openOrders:Number(r.open_orders),checkedAt},{headers:{'Cache-Control':'private, max-age=30'}});
  }catch(error){console.error('operations summary failed',error);return NextResponse.json({error:'주요 업무 점검에 실패했습니다.'},{status:500})}
}
