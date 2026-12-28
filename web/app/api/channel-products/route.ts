import {requestOrigin} from '../../../lib/request-origin';
import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';

export const dynamic='force-dynamic';
const channels=['NAVER','GODOMALL','CAFE24','COUPANG','GMARKET','AUCTION','ELEVEN','LOTTEON','SSG','OHOUSE','ALIEXPRESS'];
export async function GET(request:NextRequest){
  const sql=db();const q=(request.nextUrl.searchParams.get('q')||'').trim().slice(0,80);const pattern=`%${q.replace(/[\\%_]/g,'\\$&')}%`;
  try{const rows=await sql`SELECT cp.id,cp.channel,cp.channel_product_id,cp.channel_product_name,cp.sale_price,cp.stock_quantity,cp.status_type,cp.image_url,cp.source_kind,cp.last_synced_at,cp.product_id,cp.category_path,cp.brand_name,cp.seller_management_code,cp.discounted_price,p.name AS internal_name,p.sku AS own_code FROM channel_products cp LEFT JOIN products p ON p.id=cp.product_id WHERE cp.channel<>'SABANGNET' AND (${!q} OR cp.channel_product_id ILIKE ${pattern} ESCAPE '\' OR cp.channel_product_name ILIKE ${pattern} ESCAPE '\' OR p.name ILIKE ${pattern} ESCAPE '\') ORDER BY cp.id DESC LIMIT 200`;
    return NextResponse.json({rows},{headers:{'Cache-Control':'private, no-store'}})
  }catch(error){console.error('channel product list failed',error);return NextResponse.json({error:'쇼핑몰 상품 목록을 불러오지 못했습니다.'},{status:500})}
}
export async function POST(request:NextRequest){
  const origin=request.headers.get('origin');if(origin&&origin!==requestOrigin(request))return NextResponse.json({error:'허용되지 않은 요청입니다.'},{status:403});
  try{const body=await request.json();const channel=String(body.channel||'').trim().toUpperCase(),code=String(body.channel_product_id||'').trim().slice(0,120),actor='관리자 (사용자 식별 미연결)',productId=Number(body.product_id);
    if(!channels.includes(channel)||!code||!Number.isSafeInteger(productId)||productId<=0)return NextResponse.json({error:'쇼핑몰·상품번호·자체상품·담당자를 확인해 주세요.'},{status:400});
    const sql=db();const result=await sql.begin(async tx=>{const p=await tx`SELECT id,name FROM products WHERE id=${productId} LIMIT 1`;if(!p.length)return null;const before=await tx`SELECT id,product_id,channel,channel_product_id FROM channel_products WHERE channel=${channel} AND channel_product_id=${code} LIMIT 1`;const rows=await tx`INSERT INTO channel_products(product_id,channel,channel_product_id,channel_product_name,active,source_kind,in_current_catalog) VALUES(${productId},${channel},${code},${p[0].name},1,'MANUAL_MAPPING',0) ON CONFLICT(channel,channel_product_id) DO UPDATE SET product_id=EXCLUDED.product_id RETURNING id`;await tx`INSERT INTO product_change_log(product_id,channel,channel_product_id,actor,action,before_data,after_data) VALUES(${productId},${channel},${code},${actor},'MAP',${before.length?JSON.stringify(before[0]):null}::jsonb,${JSON.stringify({product_id:productId,channel,channel_product_id:code})}::jsonb)`;return rows[0]});
    if(!result)return NextResponse.json({error:'자체상품을 찾을 수 없습니다.'},{status:404});return NextResponse.json(result,{status:201});
  }catch(error){console.error('channel product mapping failed',error);return NextResponse.json({error:'상품번호 매핑에 실패했습니다.'},{status:500})}
}
export async function PATCH(request:NextRequest){
  const origin=request.headers.get('origin');if(origin&&origin!==requestOrigin(request))return NextResponse.json({error:'허용되지 않은 요청입니다.'},{status:403});
  try{const body=await request.json();const id=Number(body.id),actor='관리자 (사용자 식별 미연결)',name=String(body.name||'').trim().slice(0,250),image=String(body.image||'').trim().slice(0,2000),status=String(body.status||'').trim().slice(0,80),price=body.price===''?null:Number(body.price);
    if(!Number.isSafeInteger(id)||id<=0||!name||Number.isNaN(price))return NextResponse.json({error:'상품명·판매가·담당자를 확인해 주세요.'},{status:400});
    const sql=db();const result=await sql.begin(async tx=>{const before=await tx`SELECT id,product_id,channel,channel_product_id,channel_product_name,sale_price,image_url,status_type FROM channel_products WHERE id=${id} AND channel<>'SABANGNET' FOR UPDATE`;if(!before.length)return null;const updated=await tx`UPDATE channel_products SET channel_product_name=${name},sale_price=${price},image_url=${image},status_type=${status},source_kind='LOCAL_EDIT' WHERE id=${id} RETURNING id,product_id,channel,channel_product_id,channel_product_name,sale_price,image_url,status_type`;await tx`INSERT INTO product_change_log(product_id,channel,channel_product_id,actor,action,before_data,after_data) VALUES(${updated[0].product_id},${updated[0].channel},${updated[0].channel_product_id},${actor},'CHANNEL_LOCAL_EDIT',${JSON.stringify(before[0])}::jsonb,${JSON.stringify(updated[0])}::jsonb)`;return updated[0]});
    if(!result)return NextResponse.json({error:'쇼핑몰 상품을 찾을 수 없습니다.'},{status:404});return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
  }catch(error){console.error('channel product update failed',error);return NextResponse.json({error:'쇼핑몰 상품 수정에 실패했습니다.'},{status:500})}
}
