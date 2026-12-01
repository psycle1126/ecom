import {db} from './db';

export async function getDashboardData() {
  const sql = db();
  const [totals, daily, channels, top, quantity] = await Promise.all([
    sql`SELECT COALESCE(SUM(supply_amount),0) AS revenue, COALESCE(SUM(quantity),0) AS units,
               COUNT(*) AS sales_rows, MAX(sale_date) AS latest
        FROM actual_sales`,
    sql`SELECT sale_date, SUM(supply_amount) AS revenue, SUM(quantity) AS units
        FROM actual_sales WHERE sale_date >= (CURRENT_DATE - INTERVAL '29 days')::text
        GROUP BY sale_date ORDER BY sale_date`,
    sql`SELECT channel, SUM(supply_amount) AS revenue FROM actual_sales
        GROUP BY channel ORDER BY revenue DESC LIMIT 10`,
    sql`SELECT p.sku, MAX(a.product_name) AS name, SUM(a.supply_amount) AS revenue,
               SUM(a.quantity) AS units FROM actual_sales a JOIN products p ON p.id=a.product_id
        WHERE NOT (COALESCE(a.product_name,'') ~* '(모니터링\\s*트랩|먹이\\s*캡|물류비)')
        GROUP BY p.sku ORDER BY revenue DESC LIMIT 10`,
    sql`SELECT COUNT(*) AS count FROM channel_products WHERE channel='NAVER'
        AND COALESCE(in_current_catalog,1)=1`,
  ]);
  return {totals: totals[0], daily, channels, top, naver_count: quantity[0]?.count};
}
