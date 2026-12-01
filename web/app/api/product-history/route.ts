import {NextResponse} from 'next/server';
import {db} from '../../../lib/db';
export const dynamic='force-dynamic';
export async function GET(){try{const sql=db();const rows=await sql`SELECT l.id,l.product_id,p.name AS product_name,l.channel,l.channel_product_id,l.actor,l.action,l.before_data,l.after_data,l.created_at FROM product_change_log l LEFT JOIN products p ON p.id=l.product_id ORDER BY l.created_at DESC,l.id DESC LIMIT 200`;return NextResponse.json({rows},{headers:{'Cache-Control':'private, no-store'}})}catch(error){console.error('product history failed',error);return NextResponse.json({error:'상품 변경이력을 불러오지 못했습니다.'},{status:500})}}
