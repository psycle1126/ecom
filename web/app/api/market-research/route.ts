import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){const q=(request.nextUrl.searchParams.get('q')||'').trim().slice(0,80);if(!q)return NextResponse.json({rows:[]});try{const sql=db();const rows=await sql`SELECT id,category AS query,source AS channel,product_name,price,rank,product_url AS url,captured_at AS collected_at FROM market_rank_snapshots WHERE product_name ILIKE ${`%${q}%`} OR category ILIKE ${`%${q}%`} ORDER BY captured_at DESC,rank ASC LIMIT 30`;return NextResponse.json({rows},{headers:{'Cache-Control':'private, no-store'}})}catch(error){console.error('market research failed',error);return NextResponse.json({error:'가격조사 자료를 불러오지 못했습니다.'},{status:500})}}
