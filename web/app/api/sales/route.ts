import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/db';

export const dynamic='force-dynamic';
const periods=['today','week','month','lastMonth','quarter','year'] as const;
type Period=typeof periods[number];

function kstToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
function iso(date:Date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
function bounds(period:Period){
  const [y,m,d]=kstToday().split('-').map(Number);
  const today=new Date(y,m-1,d),tomorrow=new Date(y,m-1,d+1);
  if(period==='today')return [iso(today),iso(tomorrow)];
  if(period==='week')return [iso(new Date(y,m-1,d-6)),iso(tomorrow)];
  if(period==='month')return [iso(new Date(y,m-1,1)),iso(tomorrow)];
  if(period==='lastMonth')return [iso(new Date(y,m-2,1)),iso(new Date(y,m-1,1))];
  if(period==='quarter')return [iso(new Date(y,m-3,d)),iso(tomorrow)];
  return [iso(new Date(y-1,m-1,d+1)),iso(tomorrow)];
}
function clean(value:string|null){return (value||'').trim().slice(0,80)}
function like(value:string){return `%${value.replace(/[\\%_]/g,'\\$&')}%`}
const excludedProducts='(모니터링[[:space:]]*트랩|먹이[[:space:]]*캡|물류비)';

export async function GET(request:NextRequest){
  const params=request.nextUrl.searchParams;
  const period=periods.includes(params.get('period') as Period)?params.get('period') as Period:'week';
  const kind=params.get('kind')||'chart';
  const [start,end]=bounds(period);
  try{
    const sql=db();
    
    if(kind==='channels'){
      const rows=await sql`SELECT
        CASE
          WHEN COALESCE(customer,'') ~* '(네이버|스마트스토어)' THEN '네이버 스마트스토어'
          WHEN COALESCE(customer,'') ~* '쿠팡' THEN '쿠팡'
          WHEN COALESCE(customer,'') ~* '(에스에스지|SSG)' THEN 'SSG닷컴'
          WHEN COALESCE(customer,'') ~* '(십일번가|11번가)' THEN '11번가'
          WHEN COALESCE(customer,'') ~* '(롯데쇼핑|롯데온)' THEN '롯데온·롯데쇼핑'
          WHEN COALESCE(customer,'') ~* '(지마켓|이베이코리아)' THEN '지마켓'
          WHEN COALESCE(customer,'') ~* '옥션' THEN '옥션'
          WHEN COALESCE(customer,'') ~* '(알리익스프레스|AliExpres)' THEN '알리익스프레스'
          WHEN COALESCE(customer,'') ~* '(잡스몰|ZAPS MALL)' THEN '잡스몰'
          WHEN distribution='온라인(직매입)' THEN '온라인 직매입'
          ELSE '기타 이커머스'
        END AS channel,
        COUNT(*)::int AS records,COALESCE(SUM(supply_amount),0) AS supply
        FROM actual_sales WHERE sale_date >= ${start} AND sale_date < ${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
        GROUP BY 1 ORDER BY supply DESC`;
      const total=rows.reduce((sum,row)=>sum+Number(row.supply||0),0);
      return NextResponse.json({period,start,end,total,rows},{headers:{'Cache-Control':'private, max-age=30'}});
    }
    if(kind==='summary'){
      const [todayStart]=bounds('today');
      const [monthStart]=bounds('month');
      const [lastMonthStart]=bounds('lastMonth');
      const [yearStart]=bounds('year');
      const totals=await sql`SELECT
        COALESCE(SUM(a.supply_amount) FILTER (WHERE a.sale_date >= ${todayStart}),0) AS today,
        COALESCE(SUM(a.supply_amount) FILTER (WHERE a.sale_date >= ${monthStart}),0) AS month,
        COALESCE(SUM(a.supply_amount) FILTER (WHERE a.sale_date >= ${lastMonthStart} AND a.sale_date < ${monthStart}),0) AS last_month,
        COALESCE(SUM(a.supply_amount) FILTER (WHERE a.sale_date >= ${yearStart}),0) AS year,
        COALESCE(SUM(a.unit_cost*a.quantity) FILTER (WHERE a.sale_date >= ${todayStart}),0) AS today_cost,
        COALESCE(SUM(a.unit_cost*a.quantity) FILTER (WHERE a.sale_date >= ${monthStart}),0) AS month_cost,
        COALESCE(SUM(a.unit_cost*a.quantity) FILTER (WHERE a.sale_date >= ${lastMonthStart} AND a.sale_date < ${monthStart}),0) AS last_month_cost,
        COALESCE(SUM(a.unit_cost*a.quantity),0) AS year_cost,
        COALESCE(SUM(a.supply_amount) FILTER (WHERE a.sale_date >= ${todayStart} AND a.unit_cost IS NOT NULL),0) AS today_known_supply,
        COALESCE(SUM(a.supply_amount) FILTER (WHERE a.sale_date >= ${monthStart} AND a.unit_cost IS NOT NULL),0) AS month_known_supply,
        COALESCE(SUM(a.supply_amount) FILTER (WHERE a.sale_date >= ${lastMonthStart} AND a.sale_date < ${monthStart} AND a.unit_cost IS NOT NULL),0) AS last_month_known_supply,
        COALESCE(SUM(a.supply_amount) FILTER (WHERE a.unit_cost IS NOT NULL),0) AS year_known_supply,
        COUNT(*) FILTER (WHERE a.sale_date >= ${todayStart} AND a.unit_cost IS NULL)::int AS today_unknown,
        COUNT(*) FILTER (WHERE a.sale_date >= ${monthStart} AND a.unit_cost IS NULL)::int AS month_unknown,
        COUNT(*) FILTER (WHERE a.sale_date >= ${lastMonthStart} AND a.sale_date < ${monthStart} AND a.unit_cost IS NULL)::int AS last_month_unknown,
        COUNT(*) FILTER (WHERE a.unit_cost IS NULL)::int AS year_unknown
        FROM actual_sales a
        WHERE a.sale_date >= ${yearStart} AND a.sale_date < ${end} AND a.distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')`;
      const popular=await sql`SELECT TRIM(product_name) AS name, SUM(quantity) AS quantity
        FROM actual_sales WHERE sale_date >= ${monthStart} AND sale_date < ${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
        AND COALESCE(product_name,'') !~* ${excludedProducts}
        AND NULLIF(TRIM(product_name),'') IS NOT NULL
        GROUP BY 1 ORDER BY quantity DESC LIMIT 3`;
      const products=await sql`SELECT COUNT(*)::int AS count FROM products WHERE COALESCE(active,1)<>0`;
      const sync=await sql`SELECT finished_at,rows_imported FROM sync_logs WHERE channel='BIMS' AND status='SUCCESS' ORDER BY id DESC LIMIT 1`;
      return NextResponse.json({totals:totals[0],popular,productCount:products[0].count,lastSalesSync:sync[0]||null},{headers:{'Cache-Control':'private, max-age=30'}});
    }
    if(kind==='recent_sales'){
      const [y,m,d]=kstToday().split('-').map(Number);
      const recentStart=iso(new Date(y,m-1,d-89));
      const [rows,sync]=await Promise.all([
        sql`SELECT sale_date,COALESCE(distribution,'') AS distribution,
          COALESCE(NULLIF(TRIM(customer),''),'거래처 미등록') AS customer,
          COALESCE(product_name,'') AS product_name,COALESCE(quantity,0) AS quantity,
          COALESCE(supply_amount,0) AS supply
          FROM actual_sales WHERE sale_date>=${recentStart} AND sale_date<${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
          ORDER BY sale_date DESC,supply_amount DESC LIMIT 20`,
        sql`SELECT finished_at,rows_imported FROM sync_logs WHERE channel='BIMS' AND status='SUCCESS' ORDER BY id DESC LIMIT 1`
      ]);
      return NextResponse.json({rows,lastSalesSync:sync[0]||null},{headers:{'Cache-Control':'private, max-age=30'}});
    }
    if(kind==='chart'){
      const bucket=period==='year'?'month':period==='quarter'?'week':'day';
      const rows=await sql`SELECT date_trunc(${bucket},sale_date::date)::date::text AS label,
        COALESCE(SUM(supply_amount),0) AS supply,COUNT(*)::int AS records
        FROM actual_sales WHERE sale_date >= ${start} AND sale_date < ${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
        GROUP BY 1 ORDER BY 1`;
      return NextResponse.json({period,start,end,rows},{headers:{'Cache-Control':'private, max-age=15'}});
    }
    if(kind==='ranking'||kind==='price_ranking'){
      const q=clean(params.get('q')).slice(0,120);
      const rows=await sql`SELECT COALESCE(NULLIF(TRIM(a.product_name),''),'품목명 없음') AS name,
        COALESCE(SUM(a.quantity),0) AS quantity,COALESCE(SUM(a.supply_amount),0) AS supply,
        CASE WHEN COUNT(*)=COUNT(a.unit_cost) THEN SUM(a.profit) ELSE NULL END AS profit
        FROM actual_sales a
        WHERE a.sale_date >= ${start} AND a.sale_date < ${end} AND a.distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
          AND (${q}='' OR a.product_name ILIKE ${`%${q}%`})
          AND COALESCE(a.product_name,'') !~* ${excludedProducts}
        GROUP BY 1 ORDER BY ${kind==='ranking'?sql`quantity DESC,supply DESC`:sql`supply DESC,quantity DESC`} LIMIT 8`;
      return NextResponse.json({period,start,end,rows},{headers:{'Cache-Control':'private, max-age=15'}});
    }
    if(kind==='customer_breakdown'){
      const product=clean(params.get('product'));
      if(!product)return NextResponse.json({rows:[]});
      const rows=await sql`SELECT COALESCE(NULLIF(TRIM(a.customer),''),'거래처 미등록') AS customer,
        COALESCE(SUM(a.quantity),0) AS quantity,COALESCE(SUM(a.supply_amount),0) AS supply,
        CASE WHEN COUNT(*)=COUNT(a.unit_cost) THEN SUM(a.profit) ELSE NULL END AS profit
        FROM actual_sales a
        WHERE a.sale_date >= ${start} AND a.sale_date < ${end} AND a.distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
        AND TRIM(a.product_name)=${product} GROUP BY 1 ORDER BY supply DESC LIMIT 200`;
      return NextResponse.json({period,product,rows},{headers:{'Cache-Control':'private, max-age=15'}});
    }
    if(kind==='company_ranking'){
      const rows=await sql`SELECT COALESCE(NULLIF(TRIM(customer),''),'거래처 미등록') AS customer,
        COALESCE(SUM(quantity),0) AS quantity,COALESCE(SUM(supply_amount),0) AS supply,
        COUNT(*)::int AS records
        FROM actual_sales WHERE sale_date >= ${start} AND sale_date < ${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
        GROUP BY 1 ORDER BY supply DESC,quantity DESC LIMIT 100`;
      return NextResponse.json({period,start,end,rows},{headers:{'Cache-Control':'private, max-age=15'}});
    }
    if(kind==='company_detail'){
      const customer=clean(params.get('customer'));
      if(!customer)return NextResponse.json({rows:[]});
      const rows=await sql`SELECT sale_date,COALESCE(distribution,'') AS distribution,
        COALESCE(NULLIF(TRIM(customer),''),'거래처 미등록') AS customer,
        COALESCE(product_name,'') AS product_name,COALESCE(quantity,0) AS quantity,
        COALESCE(supply_amount,0) AS supply
        FROM actual_sales WHERE sale_date >= ${start} AND sale_date < ${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
        AND COALESCE(NULLIF(TRIM(customer),''),'거래처 미등록')=${customer}
        ORDER BY sale_date DESC,supply_amount DESC LIMIT 200`;
      return NextResponse.json({period,customer,rows},{headers:{'Cache-Control':'private, max-age=15'}});
    }
    if(kind==='export'){
      const rows=await sql`SELECT sale_date,COALESCE(distribution,'') AS distribution,
        COALESCE(customer,'') AS customer,COALESCE(product_name,'') AS product_name,
        COALESCE(quantity,0) AS quantity,COALESCE(supply_amount,0) AS supply
        FROM actual_sales WHERE sale_date >= ${start} AND sale_date < ${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
        ORDER BY sale_date,customer,product_name LIMIT 100000`;
      const cell=(value:unknown)=>{
        const raw=String(value??'');
        const safe=/^[\s]*[=+@\-]/.test(raw)&&Number.isNaN(Number(raw))?`'${raw}`:raw;
        return `"${safe.replaceAll('"','""')}"`;
      };
      const encoder=new TextEncoder();
      const stream=new ReadableStream<Uint8Array>({start(controller){
        controller.enqueue(encoder.encode('\uFEFF'+['일자','유통','거래처','품목명','수량','공급가액'].map(cell).join(',')+'\r\n'));
        for(let index=0;index<rows.length;index+=500){
          controller.enqueue(encoder.encode(rows.slice(index,index+500).map(row=>[row.sale_date,row.distribution,row.customer,row.product_name,row.quantity,row.supply].map(cell).join(',')).join('\r\n')+'\r\n'));
        }
        controller.close();
      }});
      return new NextResponse(stream,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="pharmcle-sales-${period}.csv"`,'Cache-Control':'private, no-store'}});
    }
    if(kind==='search'||kind==='detail'){
      const distribution=clean(params.get('distribution'));
      const customer=clean(params.get('customer'));
      const product=clean(params.get('product'));
      if(!distribution&&!customer&&!product)return NextResponse.json({rows:[],total:0});
      const distributionLike=like(distribution),customerLike=like(customer),productLike=like(product);
      if(kind==='search'){
        const rows=await sql`SELECT COALESCE(distribution,'') AS distribution,
          COALESCE(customer,'') AS customer,COALESCE(product_name,'') AS product_name,
          COALESCE(SUM(quantity),0) AS quantity,COALESCE(SUM(supply_amount),0) AS supply,
          COUNT(*)::int AS records
          FROM actual_sales WHERE sale_date >= ${start} AND sale_date < ${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
          AND COALESCE(product_name,'') !~* ${excludedProducts}
          AND (${!distribution} OR distribution ILIKE ${distributionLike} ESCAPE '\')
          AND (${!customer} OR customer ILIKE ${customerLike} ESCAPE '\')
          AND (${!product} OR product_name ILIKE ${productLike} ESCAPE '\')
          GROUP BY 1,2,3 ORDER BY supply DESC LIMIT 5`;
        return NextResponse.json({period,start,end,rows},{headers:{'Cache-Control':'private, max-age=15'}});
      }
      const page=Math.max(1,Math.min(1000,Number(params.get('page'))||1));
      const rows=await sql`SELECT sale_date,COALESCE(distribution,'') AS distribution,
        COALESCE(customer,'') AS customer,COALESCE(product_name,'') AS product_name,
        COALESCE(quantity,0) AS quantity,COALESCE(supply_amount,0) AS supply
        FROM actual_sales WHERE sale_date >= ${start} AND sale_date < ${end} AND distribution IN ('온라인(B2C)','온라인(직매입)','온라인PCO(잡스프로)')
        AND COALESCE(product_name,'') !~* ${excludedProducts}
        AND (${!distribution} OR distribution ILIKE ${distributionLike} ESCAPE '\')
        AND (${!customer} OR customer ILIKE ${customerLike} ESCAPE '\')
        AND (${!product} OR product_name ILIKE ${productLike} ESCAPE '\')
        ORDER BY sale_date DESC,supply_amount DESC LIMIT 50 OFFSET ${(page-1)*50}`;
      return NextResponse.json({period,start,end,page,rows},{headers:{'Cache-Control':'private, max-age=15'}});
    }
    return NextResponse.json({error:'지원하지 않는 조회입니다.'},{status:400});
  }catch(error){
    console.error('sales query failed',error);
    if(error instanceof Error&&error.message.includes('DATABASE_URL')){
      return NextResponse.json({error:'매출 데이터베이스 연결이 설정되지 않았습니다. Vercel 운영 환경에 Supabase DATABASE_URL을 등록해야 합니다.'},{status:503,headers:{'Cache-Control':'no-store'}});
    }
    return NextResponse.json({error:'매출 자료를 불러오지 못했습니다.'},{status:500});
  }
}
