import {requestOrigin} from '../../../lib/request-origin';
import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';

export const dynamic='force-dynamic';

export async function GET(request:NextRequest){
  const sql=db();
  const id=Number(request.nextUrl.searchParams.get('id'));
  const search=(request.nextUrl.searchParams.get('q')||'').trim().slice(0,80);
  const page=Math.max(1,Math.min(1000,Number(request.nextUrl.searchParams.get('page'))||1));
  const channel=(request.nextUrl.searchParams.get('channel')||'').trim().slice(0,40);
  const pattern=`%${search.replace(/[\\%_]/g,'\\$&')}%`;
  try{
    if(Number.isSafeInteger(id)&&id>0){
      const detail=await sql`SELECT p.id,p.sku,p.name,p.brand,p.category,p.cost_price,p.sale_price,p.active,p.image_url,p.detail_html,
        src.cells->>3 AS model_no,CASE WHEN p.sku LIKE 'SBX-%' THEN NULL ELSE p.sku END AS own_code,src.cells->>6 AS keywords,
        src.cells->>12 AS manufacturer,src.cells->>13 AS origin,src.cells->>18 AS source_status,
        src.cells->>21 AS shipping_type,src.cells->>22 AS shipping_fee,src.cells->>26 AS tag_price,
        src.cells->>27 AS option_title_1,src.cells->>28 AS option_value_1,
        src.cells->>29 AS option_title_2,src.cells->>30 AS option_value_2,
        src.cells->>31 AS original_image,src.cells->>32 AS mall_image,
        src.cells->>33 AS additional_image_2,src.cells->>34 AS additional_image_3,
        src.cells->>35 AS additional_image_4,src.cells->>36 AS additional_image_5,
        src.cells->>37 AS additional_image_6,src.cells->>38 AS additional_image_7,
        src.cells->>39 AS additional_image_8,src.cells->>40 AS additional_image_9,
        src.cells->>41 AS additional_image_10,
        cp.stock_quantity AS stock,cp.source_kind AS source_kind
        FROM products p
        LEFT JOIN LATERAL (SELECT cells FROM sabang_product_raw WHERE product_id=p.id AND sheet_name='등록용' ORDER BY imported_at DESC LIMIT 1) src ON true
        LEFT JOIN LATERAL (SELECT stock_quantity,source_kind FROM channel_products WHERE product_id=p.id AND channel='SABANGNET' ORDER BY id DESC LIMIT 1) cp ON true
        WHERE p.id=${id} LIMIT 1`;
      if(!detail.length)return NextResponse.json({error:'상품을 찾을 수 없습니다.'},{status:404});
      return NextResponse.json({product:detail[0]},{headers:{'Cache-Control':'private, no-store'}});
    }
    const count=await sql`SELECT COUNT(*)::int AS total FROM products p
      WHERE (${!search} OR p.sku ILIKE ${pattern} ESCAPE '\' OR p.name ILIKE ${pattern} ESCAPE '\')
      AND (${!channel} OR EXISTS (SELECT 1 FROM channel_products cp WHERE cp.product_id=p.id AND cp.channel=${channel}))`;
    const rows=await sql`SELECT p.id,p.name,p.brand,p.category,p.cost_price,p.sale_price,p.active,p.image_url,
      src.cells->>3 AS model_no,CASE WHEN p.sku LIKE 'SBX-%' THEN NULL ELSE p.sku END AS own_code,src.cells->>26 AS tag_price,
      COALESCE((SELECT json_agg(json_build_object('channel',cp.channel,'code',cp.channel_product_id,'name',cp.channel_product_name,'price',cp.sale_price,'stock',cp.stock_quantity,'status',cp.status_type,'image',cp.image_url) ORDER BY cp.channel)
        FROM channel_products cp WHERE cp.product_id=p.id),'[]'::json) AS channels
      FROM products p LEFT JOIN LATERAL (SELECT cells FROM sabang_product_raw WHERE product_id=p.id AND sheet_name='등록용' ORDER BY imported_at DESC LIMIT 1) src ON true
      WHERE (${!search} OR p.sku ILIKE ${pattern} ESCAPE '\' OR p.name ILIKE ${pattern} ESCAPE '\')
      AND (${!channel} OR EXISTS (SELECT 1 FROM channel_products cp WHERE cp.product_id=p.id AND cp.channel=${channel}))
      ORDER BY p.id DESC LIMIT 20 OFFSET ${(page-1)*20}`;
    return NextResponse.json({total:count[0].total,page,rows},{headers:{'Cache-Control':'private, no-store'}});
  }catch(error){console.error('product query failed',error);return NextResponse.json({error:'상품 목록을 불러오지 못했습니다.'},{status:500})}
}

function text(value:unknown,max:number){return typeof value==='string'?value.trim().slice(0,max):''}
function price(value:unknown){if(value===null||value==='')return null;const n=Number(value);return Number.isFinite(n)&&n>=0?n:NaN}
export async function POST(request:NextRequest){
  const origin=request.headers.get('origin');if(origin&&origin!==requestOrigin(request))return NextResponse.json({error:'허용되지 않은 요청입니다.'},{status:403});
  try{
    const body=await request.json();const sku=text(body.sku,80),name=text(body.name,250),brand=text(body.brand,100),category=text(body.category,200),image=text(body.image_url,2000),detail=text(body.detail_html,200000);
    const cost=price(body.cost_price),sale=price(body.sale_price);
    if(!sku||!name||Number.isNaN(cost)||Number.isNaN(sale))return NextResponse.json({error:'상품코드·상품명·가격을 확인해 주세요.'},{status:400});
    const actor='관리자 (사용자 식별 미연결)';
    const sql=db();const rows=await sql.begin(async tx=>{const created=await tx`INSERT INTO products(sku,name,brand,category,cost_price,sale_price,active,image_url,detail_html) VALUES(${sku},${name},${brand},${category},${cost},${sale},${body.active===false?0:1},${image},${detail}) RETURNING id,sku,name,brand,category,cost_price,sale_price,active,image_url,detail_html`;await tx`INSERT INTO product_change_log(product_id,channel,actor,action,after_data) VALUES(${created[0].id},'INTERNAL',${actor},'CREATE',${JSON.stringify(created[0])}::jsonb)`;return created});
    return NextResponse.json({id:rows[0].id},{status:201});
  }catch(error){console.error('product create failed',error);return NextResponse.json({error:'상품 등록에 실패했습니다. 상품코드 중복 여부를 확인해 주세요.'},{status:500})}
}
export async function PATCH(request:NextRequest){
  const origin=request.headers.get('origin');if(origin&&origin!==requestOrigin(request))return NextResponse.json({error:'허용되지 않은 요청입니다.'},{status:403});
  try{
    const body=await request.json();const id=Number(body.id),sku=text(body.sku,80),name=text(body.name,250),brand=text(body.brand,100),category=text(body.category,200),image=text(body.image_url,2000),detail=text(body.detail_html,200000);
    const cost=price(body.cost_price),sale=price(body.sale_price);
    if(!Number.isSafeInteger(id)||id<=0||!sku||!name||Number.isNaN(cost)||Number.isNaN(sale))return NextResponse.json({error:'상품 정보를 확인해 주세요.'},{status:400});
    const actor='관리자 (사용자 식별 미연결)';
    const sql=db();const rows=await sql.begin(async tx=>{const before=await tx`SELECT id,sku,name,brand,category,cost_price,sale_price,active,image_url,detail_html FROM products WHERE id=${id} FOR UPDATE`;if(!before.length)return [];const updated=await tx`UPDATE products SET sku=${sku},name=${name},brand=${brand},category=${category},cost_price=${cost},sale_price=${sale},active=${body.active===false?0:1},image_url=${image},detail_html=${detail} WHERE id=${id} RETURNING id,sku,name,brand,category,cost_price,sale_price,active,image_url,detail_html`;await tx`INSERT INTO product_change_log(product_id,channel,actor,action,before_data,after_data) VALUES(${id},'INTERNAL',${actor},'UPDATE',${JSON.stringify(before[0])}::jsonb,${JSON.stringify(updated[0])}::jsonb)`;return updated});
    if(!rows.length)return NextResponse.json({error:'상품을 찾을 수 없습니다.'},{status:404});
    return NextResponse.json({id},{headers:{'Cache-Control':'private, no-store'}});
  }catch(error){console.error('product update failed',error);return NextResponse.json({error:'상품 수정에 실패했습니다. 상품코드 중복 여부를 확인해 주세요.'},{status:500})}
}
